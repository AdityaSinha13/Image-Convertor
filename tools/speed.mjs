/* Times the finished app against PixelVolt 2.0 on this computer, through the same steps a person takes.

   node tools/speed.mjs <folder with PixelVolt 2.0> <folder with photos> [report.json]

   Needs a build (pnpm build). Set PV_CHROMIUM to use a browser other than the one Playwright installs. */
import { createReadStream, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [old, photos, report] = process.argv.slice(2);
if (!old || !photos) throw new Error('Usage: node tools/speed.mjs <2.0 folder> <photos folder> [report.json]');
const RUNS = 3;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css' };
const serve = (root) =>
  new Promise((ok) => {
    const s = createServer((q, r) => {
      const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      let file = join(root, path);
      if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
      r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      createReadStream(file).pipe(r);
    }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
  });

const all = readdirSync(photos).sort();
const batch = all.filter((n) => /^b\d+\.jpg$/.test(n));
const JOBS = {
  '100 photos to WebP': [batch, { format: 'webp' }],
  '100 photos to 800 px JPG': [batch, { format: 'jpg', mode: 'max', w: 800 }],
  '20 photos to AVIF': [batch.slice(0, 20), { format: 'avif' }],
  '10 MB photo to WebP': [['10mb.jpg'], { format: 'webp' }],
  '25 MB PNG to WebP': [['25mb.png'], { format: 'webp' }],
  '10 MB photo under 1000 KB': [['10mb.jpg'], { format: 'jpg', maxKB: 1000 }],
};

const drivers = {
  async v2(page, url, files, options) {
    await page.goto(url + '#/app/image-studio/convert');
    await page.waitForSelector('.view');
    await page.evaluate((o) => (setting('auto', false), Object.assign(queues.convert.opts, o)), options);
    const t0 = Date.now();
    await page.setInputFiles('#file', files);
    await page.waitForFunction(
      (n) => library.items.length === n && library.items.every((i) => i.state === 'ready'),
      files.length,
      { timeout: 300000 },
    );
    const read = Date.now() - t0;
    return page.evaluate(async (read) => {
      await queues.convert.start();
      return {
        read,
        took: Math.round(queues.convert.took),
        bytes: queues.convert.jobs.reduce((s, j) => s + j.out.blob.size, 0),
      };
    }, read);
  },
  async v3(page, url, files, options) {
    // Everything goes through the screen. Sizes come from the finished files, by way of the browser's own database.
    await page.addInitScript(() => localStorage.setItem('pixelvolt-3', JSON.stringify({ auto: false })));
    await page.goto(url + 'app/image-studio/convert');
    await page.getByRole('radio', { name: { webp: 'WebP', jpg: 'JPG', avif: 'AVIF' }[options.format] }).click();
    if (options.mode || options.maxKB) await page.getByText('Size and names').click();
    if (options.mode) {
      await page.getByRole('combobox', { name: 'Dimensions' }).click();
      await page.getByRole('option', { name: 'Limit the longest side' }).click();
      await page.getByLabel('Longest side (px)').fill(String(options.w));
    }
    if (options.maxKB) await page.getByLabel('Maximum file size (KB)').fill(String(options.maxKB));
    await page.keyboard.press('Tab');
    const t0 = Date.now();
    await page.getByTestId('file').setInputFiles(files);
    await page.waitForFunction((n) => document.querySelectorAll('li[data-state=idle]').length === n, files.length, {
      timeout: 300000,
    });
    const read = Date.now() - t0;
    await page.getByRole('button', { name: /^Convert \d+ image/ }).click();
    const result = page.getByRole('complementary', { name: 'Options' });
    await result.getByText(/images? ready$/).waitFor({ timeout: 300000 });
    const took = Math.round(parseFloat((await result.getByText(/^in .* seconds$/).textContent()).slice(3)) * 1000);
    const bytes = await page.evaluate(async (n) => {
      for (;;) {
        const rows = await new Promise((ok) => {
          const r = indexedDB.open('pixelvolt-3');
          r.onsuccess = () => {
            const q = r.result.transaction('blobs').objectStore('blobs').getAll(IDBKeyRange.bound('out:', 'out;'));
            q.onsuccess = () => (r.result.close(), ok(q.result));
          };
        });
        if (rows.length === n) return rows.reduce((s, x) => s + x.blob.size, 0);
        await new Promise((ok) => setTimeout(ok, 200));
      }
    }, files.length);
    return { read, took, bytes };
  },
};

const sites = { v2: await serve(old), v3: await serve(resolve(import.meta.dirname, '../apps/web/dist')) };
const out = {};
for (const [name, [files, options]] of Object.entries(JOBS)) {
  out[name] = {};
  for (const v of ['v2', 'v3']) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      const browser = await chromium.launch({ executablePath: process.env.PV_CHROMIUM || undefined });
      const page = await browser.newPage();
      runs.push(
        await drivers[v](
          page,
          sites[v].url,
          files.map((f) => join(photos, f)),
          options,
        ),
      );
      await browser.close();
    }
    const middle = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[RUNS >> 1];
    out[name][v] = { read: middle('read'), took: middle('took'), bytes: runs[0].bytes };
  }
  const { v2, v3 } = out[name];
  console.log(
    name.padEnd(28),
    `2.0: ${v2.read} + ${v2.took} ms`.padEnd(26),
    `3.0: ${v3.read} + ${v3.took} ms`.padEnd(26),
    v2.bytes === v3.bytes ? 'same bytes' : `${v2.bytes} / ${v3.bytes}`,
  );
}
if (report) writeFileSync(report, JSON.stringify({ date: new Date().toISOString(), runs: RUNS, out }, null, 1));
for (const s of Object.values(sites)) s.close();
