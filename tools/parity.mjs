/* Compares the image engine with PixelVolt 2.0, file by file and byte by byte.

   node tools/parity.mjs <folder with PixelVolt 2.0> <folder with sample images> [report.json]

   Build the engine first: pnpm --filter @pixelvolt/image-engine build:harness
   Set PV_CHROMIUM to use a browser other than the one Playwright installs. */
import { createReadStream, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [old, samples, report] = process.argv.slice(2);
if (!old || !samples) throw new Error('Usage: node tools/parity.mjs <2.0 folder> <samples folder> [report.json]');
const harness = resolve(import.meta.dirname, '../packages/image-engine/dist-harness');
if (!existsSync(harness))
  throw new Error('Build the engine first: pnpm --filter @pixelvolt/image-engine build:harness');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css' };
const serve = (root) =>
  new Promise((ok) => {
    const s = createServer((q, r) => {
      const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      if (path === '/geist.woff2') return createReadStream(join(old, 'vendor/geist.woff2')).pipe(r);
      const from = path.startsWith('/samples/') ? samples : root;
      const file = join(
        from,
        normalize(path.startsWith('/samples/') ? path.slice(8) : path === '/' ? '/index.html' : path),
      );
      if (!existsSync(file)) return r.writeHead(404).end();
      r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      createReadStream(file).pipe(r);
    }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
  });

const base = {
  format: 'png',
  quality: 82,
  bg: '#ffffff',
  mode: 'none',
  w: 0,
  h: 0,
  pct: 50,
  fit: 'inside',
  enlarge: false,
  maxKB: 0,
  shrink: true,
};
const CASES = {
  png: { bg: '' },
  jpg: { format: 'jpg' },
  webp: { format: 'webp', bg: '' },
  'webp filled': { format: 'webp', bg: '#336699' },
  avif: { format: 'avif', bg: '', mode: 'max', w: 900 },
  tiff: { format: 'tiff', bg: '', mode: 'max', w: 900 },
  gif: { format: 'gif', bg: '', mode: 'max', w: 600 },
  bmp: { format: 'bmp', mode: 'max', w: 900 },
  'png, fewer colours': { quality: 75, bg: '', lossyPng: true, mode: 'max', w: 700 },
  'jpg, 300 dpi': { format: 'jpg', dpi: 300, mode: 'max', w: 800 },
  'png, 300 dpi': { dpi: 300, bg: '', mode: 'max', w: 800 },
  'jpg, longest side': { format: 'jpg', mode: 'max', w: 640 },
  'jpg, padded': { format: 'jpg', mode: 'box', w: 1000, h: 1000, fit: 'pad' },
  'jpg, cropped': { format: 'jpg', mode: 'box', w: 500, h: 700, fit: 'cover' },
  'jpg, stretched': { format: 'jpg', mode: 'box', w: 500, h: 300, fit: 'stretch' },
  'webp, percent': { format: 'webp', bg: '', mode: 'percent', pct: 37 },
  'jpg, enlarged': { format: 'jpg', mode: 'max', w: 2600, enlarge: true },
  'jpg, under 60 KB': { format: 'jpg', maxKB: 60 },
  'webp, under 25 KB': { format: 'webp', bg: '', maxKB: 25 },
  'png, under 90 KB': { bg: '', maxKB: 90 },
};
const EDITS = {
  'turned, cropped and toned': {
    rot: 1,
    flipH: true,
    angle: 4,
    crop: { x: 0.1, y: 0.15, w: 0.7, h: 0.6 },
    adj: { exposure: 12, contrast: 14, saturation: 20, warmth: 9, vignette: 30 },
  },
  'sharpened and framed': {
    adj: { sharpen: 40, brightness: -6 },
    radius: 12,
    border: 3,
    borderColor: '#ff8800',
    shadow: 50,
    bg: '#eeeeff',
  },
  'blurred, straightened, filtered': { keyV: 20, keyH: -12, adj: { blur: 15 }, filter: 'vintage', strength: 70 },
  'text and watermark': {
    texts: [
      {
        text: 'Hello\nworld',
        x: 0.5,
        y: 0.4,
        size: 9,
        color: '#ffffff',
        plate: '#000000',
        font: 'sans',
        bold: true,
        italic: false,
        opacity: 90,
      },
    ],
    mark: { type: 'text', text: 'PixelVolt', logo: '', pos: 'tile', size: 22, opacity: 40, color: '#ffffff' },
  },
};

/* Runs in each page. `old` picks which engine it talks to. */
async function run({ isOld, name, base, cases, edits }) {
  const hash = async (b) =>
    [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16);
  const file = new File([await (await fetch('/samples/' + encodeURIComponent(name))).blob()], name);
  const out = {};
  let it, make, empty;
  try {
    if (isOld) {
      [it] = addFiles([file], true);
      await it.ready;
      if (it.state === 'bad') throw new Known(it.err);
      make = (o) => processImage(it, o);
      empty = freshEdits;
      out.look = {
        kind: it.kind,
        w: it.w,
        h: it.h,
        alpha: it.alpha,
        graphic: it.graphic,
        look: it.look.join(''),
        tone: it.tone,
        note: it.note,
        thumb: await hash(it.thumbBlob),
      };
    } else {
      const { thumb, ...r } = await engine.inspect(name, file);
      it = { id: name, file, edits: null, rev: 0, ...r };
      make = (o) => engine.processImage(it, o);
      empty = engine.freshEdits;
      out.look = {
        kind: r.kind,
        w: r.w,
        h: r.h,
        alpha: r.alpha,
        graphic: r.graphic,
        look: r.look.join(''),
        tone: r.tone,
        note: r.note,
        thumb: await hash(thumb),
      };
    }
  } catch (e) {
    return { error: isOld ? explain(e) : engine.explain(e) };
  }
  const one = async (key, o) => {
    try {
      const r = await make({ ...base, ...o });
      out[key] = {
        size: r.blob.size,
        w: r.w,
        h: r.h,
        q: r.q ?? null,
        kept: !!r.kept,
        note: r.note ?? '',
        type: r.blob.type,
        hash: await hash(r.blob),
      };
    } catch (e) {
      out[key] = { error: isOld ? explain(e) : engine.explain(e) };
    }
  };
  for (const [k, o] of Object.entries(cases)) await one(k, o);
  for (const [k, e] of Object.entries(edits)) {
    const f = empty();
    it.edits = { ...f, ...e, adj: { ...f.adj, ...e.adj } };
    it.rev = (it.rev || 0) + 1;
    await one('edit: ' + k, { format: 'webp', bg: '', mode: 'max', w: 900 });
  }
  return out;
}

const browser = await chromium.launch({ executablePath: process.env.PV_CHROMIUM || undefined });
const a = await serve(old);
const b = await serve(harness);
const page = async (url, ready) => {
  const p = await browser.newPage();
  await p.goto(url);
  await p.waitForFunction(ready, null, { timeout: 60000 });
  return p;
};
const pa = await page(
  a.url + '#/app',
  () => typeof route === 'function' && typeof processImage === 'function' && typeof Startup === 'object',
);
const pb = await page(b.url, () => !!window.engine);
await pa.evaluate(() => {
  settings.auto = false;
  return document.fonts.load('600 20px Geist');
});
// Text is drawn with the app's own font, so the bare page needs it too
await pb.evaluate(async () => {
  const f = new FontFace('Geist', 'url(/geist.woff2)', { weight: '100 900' });
  document.fonts.add(await f.load());
});
const workers = new Set();
pb.on('worker', (w) => workers.add(w.url().replace(/.*\/([a-z]+)\.worker.*/, '$1')));

const names = readdirSync(samples)
  .filter((n) => /\.(jpe?g|png|webp|avif|gif|tiff?|bmp|svg|heic)$/i.test(n))
  .sort();
let same = 0;
const different = [];
const all = {};
for (const name of names) {
  const args = { name, base, cases: CASES, edits: EDITS };
  const x = await pa.evaluate(run, { isOld: true, ...args });
  const y = await pb.evaluate(run, { isOld: false, ...args });
  all[name] = { v2: x, v3: y };
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)]))
    if (JSON.stringify(x[k]) === JSON.stringify(y[k])) same++;
    else different.push({ name, case: k, v2: x[k], v3: y[k] });
  console.log(name, different.filter((d) => d.name === name).length ? 'DIFFERENT' : 'same');
}
const routes = await pb.evaluate(() => ({
  worker: performance.getEntriesByName('pixelvolt:worker').length,
  page: performance.getEntriesByName('pixelvolt:page').length,
}));
console.log(`\n${same} results identical, ${different.length} different, over ${names.length} files`);
console.log('Routes taken by the new engine:', routes, 'workers used:', [...workers].join(', '));
for (const d of different) console.log(JSON.stringify(d));
if (report) writeFileSync(report, JSON.stringify({ same, different, routes, all }, null, 1));
await browser.close();
a.close();
b.close();
process.exit(different.length ? 1 : 0);
