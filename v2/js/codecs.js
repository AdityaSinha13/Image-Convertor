'use strict';
/* Reading, resizing and writing images. Heavy codecs load from vendor/ only when needed and run in workers. */

const FORMATS = {
  png: { label: 'PNG', mime: 'image/png', alpha: true, lossy: false, about: 'No quality loss. Keeps transparency.' },
  jpg: { label: 'JPG', mime: 'image/jpeg', alpha: false, lossy: true, about: 'Small photos. No transparency. Some detail is lost.' },
  webp: { label: 'WebP', mime: 'image/webp', alpha: true, lossy: true, about: 'Smaller than JPG. Keeps transparency. Some detail is lost.' },
  avif: { label: 'AVIF', mime: 'image/avif', alpha: true, lossy: true, about: 'Smallest files, slowest to make. Some older apps cannot open it.' },
  tiff: { label: 'TIFF', mime: 'image/tiff', alpha: true, lossy: false, about: 'No quality loss, very large files. Tagged 300 dpi for print.' },
  gif: { label: 'GIF', mime: 'image/gif', alpha: true, lossy: true, about: '256 colours, still image. Transparency is on or off, with no soft edges.' },
  bmp: { label: 'BMP', mime: 'image/bmp', alpha: false, lossy: false, about: 'No quality loss, very large files. No transparency.' },
};
const KIND = { PNG: 'png', JPG: 'jpg', WebP: 'webp', AVIF: 'avif', TIFF: 'tiff', GIF: 'gif', BMP: 'bmp' };
const ACCEPT = 'image/*,.heic,.heif,.avif,.tif,.tiff,.bmp,.svg,.webp,.jfif';
const ALPHA_KINDS = new Set(['PNG', 'WebP', 'AVIF', 'TIFF', 'GIF', 'SVG', 'HEIC', 'ICO']);
const TOO_BIG = 'This image has more pixels than this browser can handle safely. Try a computer, or a smaller copy.';

/* ---------- Loading codecs ---------- */
const scripts = {};
const loadScript = src => scripts[src] ??= new Promise((ok, no) => {
  const s = h('script', { src });
  s.onload = ok; s.onerror = () => { delete scripts[src]; s.remove(); no(new Known('Part of the app could not be loaded. Check that the vendor folder is next to index.html, then retry.')); };
  document.head.append(s);
});
// Large files arrive as text. The browser turns them into bytes far faster than a loop on the page can.
async function bytesOf(s) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
  try { return new Uint8Array(await (await fetch('data:application/octet-stream;base64,' + s)).arrayBuffer()); } catch { return fromB64(s); }
}
const fromB64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };

// The code each worker runs. LIB is the codec, W the WebAssembly bytes if it needs them.
const HANDLERS = {
  tiff(LIB) {
    return {
      decode({ buf, pixels }) {
        const pages = LIB.decode(buf).filter(p => p.t256), p = pages[0];
        if (!p) throw new Error('empty');
        if (p.t256[0] * p.t257[0] > pixels) throw new Error('TOOBIG');
        LIB.decodeImage(buf, p);
        if (!p.width || !p.data || !p.data.length) throw new Error('empty');
        const rgba = LIB.toRGBA8(p);
        return { w: p.width, h: p.height, pages: pages.length, orient: p.t274 && p.t274[0], buf: rgba.buffer.byteLength === rgba.length ? rgba.buffer : rgba.slice().buffer };
      },
      encode: ({ buf, w, h, alpha }) => ({ buf: LIB.encodeImage(buf, w, h, { t282: [[300, 1]], t283: [[300, 1]], t296: [2], t305: ['PixelVolt'], t338: [alpha ? 2 : 0] }) }),
    };
  },
  png: LIB => ({ encode: ({ buf, w, h, colours }) => ({ buf: LIB.encode([buf], w, h, colours) }) }),
  gif: LIB => ({
    encode({ buf, w, h, alpha }) {
      const px = new Uint8Array(buf), f = alpha ? 'rgba4444' : 'rgb565', pal = LIB.quantize(px, 256, { format: f, oneBitAlpha: alpha ? 127 : false, clearAlpha: true });
      const idx = LIB.applyPalette(px, pal, f), t = alpha ? pal.findIndex(c => c[3] === 0) : -1, g = LIB.GIFEncoder();
      g.writeFrame(idx, w, h, { palette: pal, transparent: t >= 0, transparentIndex: Math.max(0, t) }); g.finish();
      return { buf: g.bytes().slice().buffer };
    },
  }),
  avif(LIB, wasm) {
    const ready = LIB({ wasmBinary: wasm, noInitialRun: true, locateFile: f => f });
    return { async encode({ buf, w, h, quality }) {
      const r = (await ready).encode(new Uint8Array(buf), w, h, { quality, qualityAlpha: -1, denoiseLevel: 0, tileColsLog2: 0, tileRowsLog2: 0, speed: w * h > 3e6 ? 9 : 7, subsample: quality > 88 ? 3 : 1, chromaDeltaQ: false, sharpness: 0, tune: 0, enableSharpYUV: false, bitDepth: 8, lossless: false });
      if (!r) throw new Error('encode'); return { buf: r.slice().buffer };
    } };
  },
  webp(LIB, wasm) {
    const ready = LIB({ wasmBinary: wasm, noInitialRun: true, locateFile: f => f });
    return { async encode({ buf, w, h, quality }) {
      const r = (await ready).encode(new Uint8Array(buf), w, h, { quality, target_size: 0, target_PSNR: 0, method: 4, sns_strength: 50, filter_strength: 60, filter_sharpness: 0, filter_type: 1, partitions: 0, segments: 4, pass: 1, show_compressed: 0, preprocessing: 0, autofilter: 0, partition_limit: 0, alpha_compression: 1, alpha_filtering: 1, alpha_quality: 100, lossless: 0, exact: 0, image_hint: 0, emulate_jpeg_size: 0, thread_level: 0, low_memory: 0, near_lossless: 100, use_delta_palette: 0, use_sharp_yuv: 0 });
      if (!r) throw new Error('encode'); return { buf: r.slice().buffer };
    } };
  },
};
const workers = {}, codecWasm = {};
const CODEC_LANES = { avif: 8, webp: 4, png: 4, gif: 2, tiff: 2 };
async function codec(name, op, args, task) {
  await loadScript(`vendor/${name}.js`);
  const wasm = name === 'avif' || name === 'webp', all = workers[name] ||= [];
  if (wasm && !codecWasm[name]) { await loadScript(`vendor/${name}-wasm.js`); codecWasm[name] ||= await bytesOf(Vendor[name + 'Wasm']); }
  let k = all.find(x => !x.calls.size);
  if (!k && all.length < Math.min(CODEC_LANES[name], Machine.lanes())) {
    const code = `let api;const make=(${String(HANDLERS[name]).replace(/^(tiff|avif|webp)\(/, 'function(')});const LIB=(${Vendor[name]})();
      onmessage=async e=>{const {id,op,args,wasm}=e.data;try{api??=make(LIB,wasm);const r=await api[op](args);postMessage({id,r},[r.buf])}catch(x){postMessage({id,error:String(x&&x.message||x)})}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    k = { w: new Worker(url), calls: new Map(), n: 0, wasm: codecWasm[name] }; all.push(k);
    k.w.onmessage = ({ data }) => { const c = k.calls.get(data.id); k.calls.delete(data.id); data.error ? c?.no(new Error(data.error)) : c?.ok(data.r); };
    k.w.onerror = e => { e.preventDefault?.(); dropCodec(name, k, new Error('worker stopped')); };
    k.w.onmessageerror = () => dropCodec(name, k, new Error('worker stopped'));
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  k ||= all.reduce((a, b) => b.calls.size < a.calls.size ? b : a);
  clearTimeout(k.idle); if (task) task.stop = () => dropCodec(name, k);
  const p = new Promise((ok, no) => {
    const id = ++k.n; k.calls.set(id, { ok, no });
    k.w.postMessage({ id, op, args, wasm: k.wasm }, [args.buf]); k.wasm = undefined;
  });
  const rest = () => { clearTimeout(k.idle); k.idle = setTimeout(() => { if (!k.calls.size) dropCodec(name, k); }, 30000); };
  p.then(rest, rest);
  return p;
}
function dropCodec(name, k, err = new Stopped()) { k.w.terminate(); workers[name] = (workers[name] || []).filter(x => x !== k); k.calls.forEach(c => c.no(err)); k.calls.clear(); }
function stopWorker(name, err) { for (const k of [...workers[name] || []]) dropCodec(name, k, err); }

/* ---------- Identifying files by their bytes ---------- */
async function sniff(f) {
  const b = new Uint8Array(await f.slice(0, 1024).arrayBuffer()), s = String.fromCharCode(...b);
  if (s.startsWith('\x89PNG\r\n')) return 'PNG';
  if (s.startsWith('\xff\xd8\xff')) return 'JPG';
  if (s.startsWith('GIF8')) return 'GIF';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'WebP';
  if (s.startsWith('II*\0') || s.startsWith('MM\0*')) return 'TIFF';
  if (s.slice(4, 8) === 'ftyp') { const t = s.slice(8, 64); return /avi[fs]/.test(t) ? 'AVIF' : /hei|hev|mif1|msf1/.test(t) ? 'HEIC' : 'video'; }
  if (s.startsWith('BM') && b[14] >= 12) return 'BMP';
  if (s.startsWith('\0\0\x01\0')) return 'ICO';
  if (s.startsWith('%PDF')) return 'PDF';
  if (/<svg[\s>]/i.test(s) || /\.svg$/i.test(f.name || '') && /^[\s\ufeff\xef\xbb\xbf]*</.test(s)) return 'SVG';
  return '';
}
// Pixel size from the header, so an oversized image is refused before it is decoded
async function headerSize(f, kind) {
  const head = new Uint8Array(await f.slice(0, kind === 'JPG' ? 1048576 : 64).arrayBuffer()), v = new DataView(head.buffer), n = head.length;
  try {
    if (kind === 'PNG') return [v.getUint32(16), v.getUint32(20)];
    if (kind === 'GIF') return [v.getUint16(6, true), v.getUint16(8, true)];
    if (kind === 'BMP') return [Math.abs(v.getInt32(18, true)), Math.abs(v.getInt32(22, true))];
    if (kind === 'WebP') {
      const t = String.fromCharCode(...head.slice(12, 16));
      if (t === 'VP8X') return [1 + (v.getUint32(24, true) & 0xffffff), 1 + (v.getUint32(27, true) & 0xffffff)];
      if (t === 'VP8 ') return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
      if (t === 'VP8L') { const x = v.getUint32(21, true); return [1 + (x & 0x3fff), 1 + (x >>> 14 & 0x3fff)]; }
    }
    if (kind === 'JPG') for (let p = 2; p + 9 < n;) {
      if (head[p] !== 0xff) { p++; continue; }
      const m = head[p + 1];
      if (m === 0xff) { p++; continue; }
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [v.getUint16(p + 7), v.getUint16(p + 5)];
      p += 2 + (m === 1 || m >= 0xd0 && m <= 0xd8 ? 0 : v.getUint16(p + 2));
    }
  } catch { /* short or odd header: the decoder decides */ }
  return null;
}
function guard(w, h) { if (w > LIMITS.side || h > LIMITS.side || w * h > LIMITS.pixels) throw new Known(TOO_BIG); }

function gifFrames(b) {
  let p = 13, n = 0; if (b[10] & 128) p += 3 << (b[10] & 7) + 1;
  while (p < b.length) {
    const t = b[p++];
    if (t === 0x2c) { n++; const f = b[p + 8]; p += 9; if (f & 128) p += 3 << (f & 7) + 1; p++; } else if (t === 0x21) p++; else break;
    while (p < b.length && b[p]) p += b[p] + 1;
    p++;
  }
  return n;
}
function webpFrames(b) {
  const v = new DataView(b.buffer); let n = 0;
  for (let p = 12; p + 8 <= b.length;) { if (v.getUint32(p) === 0x414e4d46) n++; const z = v.getUint32(p + 4, true); p += 8 + z + (z & 1); }
  return n;
}

/* ---------- SVG: cleaned before it is ever drawn ---------- */
const unescapeCss = t => t.replace(/\\([0-9a-f]{1,6})\s?|\\(.)/gi, (_, x, c) => x ? String.fromCodePoint(Math.min(parseInt(x, 16), 0x10ffff) || 0xfffd) : c);
const RASTER = /^\s*data:image\/(png|jpe?g|gif|webp|avif|bmp);base64,/i;
const outside = v => { const t = unescapeCss(v).replace(/\/\*[\s\S]*?\*\//g, ''); return /@import|expression\s*\(|image-set\s*\(|javascript:/i.test(t) || [...t.matchAll(/url\(\s*['"]?\s*([^)]*)/gi)].some(m => !m[1].startsWith('#') && !RASTER.test(m[1])); };
function cleanSvg(text, side = settings.svgSide) {
  if (text.length > LIMITS.svg) throw new Known('This SVG is too large to open safely.');
  if (/<!ENTITY|<!DOCTYPE[^>]*\[/i.test(text)) throw new Known('This SVG defines its own entities, which can be used to hide unsafe content, so it was not opened.');
  const d = new DOMParser().parseFromString(text, 'image/svg+xml'), r = d.documentElement;
  if (d.querySelector('parsererror') || r.localName !== 'svg') throw new Known('This SVG is not valid, so it could not be drawn.');
  let removed = 0;
  for (const n of [...d.childNodes]) if (n.nodeType === 7) { n.remove(); removed++; }
  const BAD = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed', 'audio', 'video', 'canvas', 'handler', 'listener']);
  const all = [...d.getElementsByTagName('*')];
  if (all.length > 100000) throw new Known('This SVG has too many parts to open safely.');
  for (const e of all) {
    const tag = e.localName.toLowerCase();
    if (BAD.has(tag) || (tag === 'set' || tag.startsWith('animate')) && /href|^on/i.test(e.getAttribute('attributeName') || '')) { e.remove(); removed++; continue; }
    if (tag === 'style' && outside(e.textContent)) { e.textContent = ''; removed++; }
    for (const a of [...e.attributes]) {
      const n = a.localName.toLowerCase();
      if (n.startsWith('on') || n === 'base' || n === 'src' || n === 'href' && !/^\s*#/.test(a.value) && !(RASTER.test(a.value) && /^(image|feimage)$/.test(tag)) || n !== 'href' && outside(a.value)) { e.removeAttributeNode(a); removed++; }
    }
  }
  const px = n => { const m = /^\s*([\d.]+)(px)?\s*$/.exec(r.getAttribute(n) || ''); return m ? +m[1] : 0; };
  const v = (r.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), box = v.length === 4 && v[2] > 0 && v[3] > 0;
  let w = px('width'), hh = px('height');
  if (!(w && hh)) { if (box) { const q = v[2] / v[3]; w = w || (hh ? hh * q : v[2]); hh = w / q; } else { w = w || 300; hh = hh || 150; } }
  if (!box) r.setAttribute('viewBox', `0 0 ${w} ${hh}`);
  const k = side / Math.max(w, hh); w = Math.max(1, Math.round(w * k)); hh = Math.max(1, Math.round(hh * k));
  r.setAttribute('width', w); r.setAttribute('height', hh);
  return { blob: new Blob([new XMLSerializer().serializeToString(d)], { type: 'image/svg+xml' }), w, h: hh, removed };
}

/* ---------- Decoding to a canvas ---------- */
function canvas(w, h, read) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); guard(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.x = c.getContext('2d', read ? { willReadFrequently: true } : undefined);
  if (!c.x) throw new Known(TOO_BIG);
  c.x.imageSmoothingQuality = 'high';
  return c;
}
const free = c => { if (c) { if (c.close) c.close(); else c.width = c.height = 0; } };
async function viaImg(blob, w, h) {
  const u = URL.createObjectURL(blob), im = new Image();
  try { im.src = u; await im.decode(); const c = canvas(w || im.naturalWidth, h || im.naturalHeight); c.x.drawImage(im, 0, 0, c.width, c.height); return c; }
  finally { URL.revokeObjectURL(u); im.src = ''; }
}
function turn(c, o) {
  if (!(o > 1 && o < 9)) return c;
  const { width: w, height: hh } = c, r = canvas(o > 4 ? hh : w, o > 4 ? w : hh);
  r.x.setTransform(...[[-1, 0, 0, 1, w, 0], [-1, 0, 0, -1, w, hh], [1, 0, 0, -1, 0, hh], [0, 1, 1, 0, 0, 0], [0, 1, -1, 0, hh, 0], [0, -1, -1, 0, hh, w], [0, -1, 1, 0, 0, w]][o - 2]);
  r.x.drawImage(c, 0, 0); r.x.setTransform(1, 0, 0, 1, 0, 0); free(c); return r;
}
const rgba = c => c.x.getImageData(0, 0, c.width, c.height).data.buffer;
async function decodeFile(file, kind, info = {}) {
  if (!file.size) throw new Known('This file is empty.');
  if (file.size > LIMITS.file) throw new Known(`This file is over ${size(LIMITS.file)}, which is more than the app opens.`);
  if (kind === 'video') throw new Known('This is a video. PixelVolt works with still images.');
  if (kind === 'PDF') throw new Known('This is a PDF, not an image.');
  if (!kind) throw new Known('This is not an image format PixelVolt can read.');
  const hs = await headerSize(file, kind);
  if (hs) { if (!hs[0] || !hs[1]) throw new Known(`This ${kind} could not be opened. It may be damaged or incomplete.`); guard(...hs); }
  try {
    if (kind === 'SVG') { const s = cleanSvg(await file.text()); if (s.removed) info.note = 'Scripts or outside links were removed from this SVG.'; return await viaImg(s.blob, s.w, s.h); }
    if (kind === 'TIFF') {
      const r = await codec('tiff', 'decode', { buf: await file.arrayBuffer(), pixels: LIMITS.pixels }), c = canvas(r.w, r.h);
      c.x.putImageData(new ImageData(new Uint8ClampedArray(r.buf), r.w, r.h), 0, 0);
      if (r.pages > 1) { info.note = `Page 1 only. This TIFF has ${r.pages} pages.`; info.pages = r.pages; }
      return turn(c, r.orient);
    }
    framesNote(Object.assign(info, { kind }), await frameCount(file, kind)); delete info.kind;
    try { return await viaImg(file); } catch (e) { if (kind !== 'HEIC' || e instanceof Known) throw e; }
    await loadScript('vendor/heic.js');
    const b = await Vendor.heic({ blob: file, type: 'bitmap' });
    try { const c = canvas(b.width, b.height); c.x.drawImage(b, 0, 0); return c; } finally { b.close(); }
  } catch (e) {
    if (e instanceof Known || e instanceof Stopped) throw e;
    if (/TOOBIG/.test(e?.message)) throw new Known(TOO_BIG);
    throw new Known(`This ${kind} could not be opened. It may be damaged or incomplete.`);
  }
}
// The last few originals stay decoded for a moment, so stepping between tools is quick
const cache = new Map();
let cacheTimer;
async function decode(it) {
  if (cache.has(it.id)) { const c = cache.get(it.id); cache.delete(it.id); cache.set(it.id, c); return c; }
  const c = await decodeFile(it.file, it.kind, {});
  cache.set(it.id, c);
  while (cache.size > 1 && (cache.size > 3 || [...cache.values()].reduce((a, x) => a + x.width * x.height, 0) > 5e7)) cache.delete(cache.keys().next().value);
  clearTimeout(cacheTimer); cacheTimer = setTimeout(() => cache.clear(), 60000);
  return c;
}
// The image as the person sees it: the original, with any edits applied. Callers must not draw on it.
async function loadSource(it, original) {
  await it.ready;
  if (it.state === 'bad') throw new Known(it.err);
  const c = await decode(it);
  return it.edits && !original ? renderEdits(c, it.edits) : c;
}

/* ---------- First look at a new image ---------- */
async function inspect(it, task) {
  it.kind = await sniff(it.file); it.key ||= newId(); it.addedAt ||= Date.now();
  if (it.file.size > LIMITS.file || !it.file.size) await decodeFile(it.file, it.kind);      // says what is wrong
  if (ImagePool.can && FAST.has(it.kind)) {
    const hs = await headerSize(it.file, it.kind); if (hs) { if (!hs[0] || !hs[1]) throw new Known(`This ${it.kind} could not be opened. It may be damaged or incomplete.`); guard(...hs); if (task) task.cost = Machine.cost(...hs) / 3; }
    try { const r = await ImagePool.run('look', { key: it.key + '-0', blob: it.file, kind: it.kind }, { task }); const { thumb, frames, ...o } = r; Object.assign(it, o); framesNote(it, frames); setThumb(it, thumb); return; }
    catch (e) { if (e instanceof Known || e instanceof Stopped) throw e; if (/TOOBIG/.test(e.message)) throw new Known(TOO_BIG); }      // the page tries once itself, and explains if it fails too
  }
  const info = {}, c = await decodeFile(it.file, it.kind, info);
  Object.assign(it, info, { w: c.width, h: c.height });
  await measure(it, c);
  cache.set(it.id, c); if (cache.size > 2) cache.delete(cache.keys().next().value);
}
const FAST = new Set(['PNG', 'JPG', 'WebP', 'AVIF', 'GIF', 'BMP']);
function framesNote(it, n) { if (!(n > 1)) return; it.frames = n; it.note = it.kind === 'PNG' ? 'This PNG is animated. Changes apply to its first frame only.' : it.kind === 'AVIF' ? 'First frame only. This AVIF is animated.' : `First frame only. This ${it.kind} has ${n} frames.`; }
async function frameCount(file, kind) {
  if (kind === 'GIF' || kind === 'WebP') { const b = new Uint8Array(await file.arrayBuffer()); return kind === 'GIF' ? gifFrames(b) : webpFrames(b); }
  if (kind === 'PNG') return /acTL/.test(String.fromCharCode(...new Uint8Array(await file.slice(0, 512).arrayBuffer()))) ? 2 : 1;
  if (kind === 'AVIF') return await file.slice(8, 12).text() === 'avis' ? 2 : 1; return 1;
}
function setThumb(it, blob) { if (it.thumb.startsWith('blob:')) Links.drop(it.thumb); it.thumbBlob = blob; it.thumb = Links.make(blob); }
async function measure(it, c) { const { t, r } = lookAt(c, it.kind, !!it.edits); Object.assign(it, r); setThumb(it, await toBlob(t, r.alpha ? 'image/png' : 'image/jpeg', .82)); free(t); }
// A small picture, plus what the app needs to know about the image: see-through parts, flat artwork, a fingerprint for finding duplicates
function lookAt(c, kind, edited) {
  const r = {}, s = Math.min(1, 320 / Math.max(c.width, c.height)), t = scaleTo(c, Math.max(1, c.width * s), Math.max(1, c.height * s), true), d = t.x.getImageData(0, 0, t.width, t.height).data;
  let clear = 0, flat = 0, near = 0; const seen = new Set();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 250) clear++;
    seen.add(d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3);
    if (i && Math.abs(d[i] - d[i - 4]) + Math.abs(d[i + 1] - d[i - 3]) + Math.abs(d[i + 2] - d[i - 2]) < 3) flat++;
    near++;
  }
  r.alpha = ALPHA_KINDS.has(kind) || edited ? clear > 0 : false;
  r.graphic = flat / near > .72 && seen.size < 900;
  const g = canvas(9, 8, true); g.x.fillStyle = '#fff'; g.x.fillRect(0, 0, 9, 8); g.x.drawImage(t, 0, 0, 9, 8);
  const p = g.x.getImageData(0, 0, 9, 8).data, lum = i => p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
  r.look = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) r.look.push(lum(y * 9 + x) > lum(y * 9 + x + 1) ? 1 : 0);
  r.tone = [0, 0, 0]; for (let i = 0; i < 72; i++) for (let k = 0; k < 3; k++) r.tone[k] += p[i * 4 + k] / 72;
  return { t, r };
}

/* ---------- Resizing ---------- */
// Halves in steps for large reductions, which keeps fine detail clean in every browser
function scaleTo(src, w, h, read) {
  let c = src;
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  while (c.width > w * 2 && c.height > h * 2) { const n = canvas(c.width / 2, c.height / 2); n.x.drawImage(c, 0, 0, n.width, n.height); if (c !== src) free(c); c = n; }
  const out = canvas(w, h, read); out.x.drawImage(c, 0, 0, w, h); if (c !== src) free(c);
  return out;
}
function plan(sw, sh, r) {
  const lim = k => r.enlarge ? k : Math.min(1, k), same = { cw: sw, ch: sh, dx: 0, dy: 0, dw: sw, dh: sh };
  const even = k => { const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k)); return { cw: w, ch: h, dx: 0, dy: 0, dw: w, dh: h }; };
  if (r.mode === 'percent' && r.pct > 0) return even(r.pct / 100);
  if (r.mode === 'max' && r.w > 0) return even(lim(r.w / Math.max(sw, sh)));
  if (r.mode === 'box' && (r.w > 0 || r.h > 0)) {
    const w = r.w || 0, hh = r.h || 0;
    if (!w || !hh || r.fit === 'inside') return even(lim(Math.min(w ? w / sw : Infinity, hh ? hh / sh : Infinity)));
    if (r.fit === 'stretch') return { cw: w, ch: hh, dx: 0, dy: 0, dw: w, dh: hh };
    if (r.fit === 'pad') { const k = lim(Math.min(w / sw, hh / sh)), dw = sw * k, dh = sh * k; return { cw: w, ch: hh, dx: (w - dw) / 2, dy: (hh - dh) / 2, dw, dh }; }
    let k = Math.max(w / sw, hh / sh), cw = w, ch = hh;            // cover: fill the box, trim what is outside
    if (k > 1 && !r.enlarge) { cw = Math.round(w / k); ch = Math.round(hh / k); k = 1; }
    return { cw, ch, dx: (cw - sw * k) / 2, dy: (ch - sh * k) / 2, dw: sw * k, dh: sh * k };
  }
  return same;
}
function resized(src, o) {
  const p = plan(src.width, src.height, o);
  if (p.cw === src.width && p.ch === src.height && p.dw === p.cw && p.dh === p.ch && !p.dx && !p.dy) return src;
  guard(p.cw, p.ch);
  const s = scaleTo(src, p.dw, p.dh);
  if (p.cw === s.width && p.ch === s.height && Math.abs(p.dx) < 1 && Math.abs(p.dy) < 1) return s;
  const c = canvas(p.cw, p.ch);
  if (o.bg) { c.x.fillStyle = o.bg; c.x.fillRect(0, 0, p.cw, p.ch); }
  c.x.drawImage(s, Math.round(p.dx), Math.round(p.dy)); free(s);
  return c;
}

/* ---------- Encoding ---------- */
const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Known(TOO_BIG)), type, q));
const pngColours = q => q >= 100 ? 0 : q >= 90 ? 256 : q >= 70 ? 128 : q >= 50 ? 64 : q >= 30 ? 32 : 16;
async function encode(c, format, q = 90, o = {}) {
  const F = FORMATS[format], bg = o.bg || '#ffffff', { width: w, height: hh } = c;
  let src = c;
  if (!F.alpha || o.bg) { src = canvas(w, hh); src.x.fillStyle = bg; src.x.fillRect(0, 0, w, hh); src.x.drawImage(c, 0, 0); }
  const done = b => { if (src !== c) free(src); return new Blob([b], { type: F.mime }); };
  if (format === 'png') { const n = o.lossyPng ? pngColours(q) : 0; return done(n ? (await codec('png', 'encode', { buf: rgba(src), w, h: hh, colours: n })).buf : await toBlob(src, F.mime)); }
  if (format === 'jpg') return done(await toBlob(src, F.mime, q / 100));
  if (format === 'webp') { if (!encode.noWebp) { const b = await toBlob(src, F.mime, Math.min(.99, q / 100)); if (b.type === F.mime) return done(b); encode.noWebp = true; } return done((await codec('webp', 'encode', { buf: rgba(src), w, h: hh, quality: q })).buf); }
  if (format === 'avif') return done((await codec('avif', 'encode', { buf: rgba(src), w, h: hh, quality: q })).buf);
  if (format === 'bmp') return done(bmp(rgba(src), w, hh));
  const buf = rgba(src), alpha = hasAlpha(buf);
  return done((await codec(format, 'encode', { buf, w, h: hh, alpha })).buf);
}
// Print resolution written into JPG and PNG headers. It changes the printed size, not the pixels.
async function setDpi(blob, format, dpi) {
  if (!dpi || !['jpg', 'png'].includes(format)) return blob; const b = new Uint8Array(await blob.arrayBuffer());
  if (format === 'jpg') { if (b[2] === 0xff && b[3] === 0xe0) { b[13] = 1; b[14] = b[16] = dpi >> 8; b[15] = b[17] = dpi & 255; return new Blob([b], { type: blob.type }); } return new Blob([b.subarray(0, 2), new Uint8Array([255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0]), b.subarray(2)], { type: blob.type }); }
  const out = [b.subarray(0, 8)]; for (const s of pngParts(b)) { if (s.type === 'pHYs') continue; out.push(b.subarray(s.at, s.end)); if (s.type === 'IHDR') { const c = new Uint8Array(21), v = new DataView(c.buffer), m = Math.round(dpi / .0254); v.setUint32(0, 9); c.set([112, 72, 89, 115], 4); v.setUint32(8, m); v.setUint32(12, m); c[16] = 1; v.setUint32(17, await crc32(new Blob([c.subarray(4, 17)]))); out.push(c); } } return new Blob(out, { type: blob.type });
}
const hasAlpha = buf => { const a = new Uint8Array(buf); for (let i = 3; i < a.length; i += 4) if (a[i] < 255) return true; return false; };
function bmp(buf, w, hh) {
  const s = new Uint8Array(buf), row = w * 3 + 3 & ~3, out = new Uint8Array(54 + row * hh), v = new DataView(out.buffer);
  out[0] = 66; out[1] = 77;
  [[2, out.length], [10, 54], [14, 40], [18, w], [22, hh], [34, row * hh], [38, 11811], [42, 11811]].forEach(([o, x]) => v.setUint32(o, x, true));
  v.setUint16(26, 1, true); v.setUint16(28, 24, true);
  for (let y = 0; y < hh; y++) for (let x = 0, i = y * w * 4, p = 54 + (hh - 1 - y) * row; x < w; x++, i += 4, p += 3) { out[p] = s[i + 2]; out[p + 1] = s[i + 1]; out[p + 2] = s[i]; }
  return out;
}

/* ---------- One image, start to finish ---------- */
// o: format, quality, bg, mode, w, h, pct, fit, enlarge, maxKB, shrink, lossyPng, keepSmaller
async function processImage(it, o, alive = () => true, task) {
  await it.ready;
  if (it.state === 'bad') throw new Known(it.err);
  const check = () => { if (!alive()) throw new Stopped(); };
  const untouched = !it.edits && KIND[it.kind] === o.format, p = plan(it.w, it.h, o), sameSize = p.cw === it.w && p.ch === it.h && p.dw === it.w && p.dh === it.h;
  const fits = !o.maxKB || it.size <= o.maxKB * 1024;
  if (untouched && sameSize && fits && !o.recompress && !o.dpi && !(o.bg && it.alpha)) return { blob: it.file, w: it.w, h: it.h, kept: true, note: `Already ${FORMATS[o.format].label}, kept as it is.` };
  check();
  const hit = Results.get(it, o); if (hit) return hit;
  let r = await fastProcess(it, o, { check, task }); check(); r ||= await slowProcess(it, o, check); check();
  const max = o.maxKB * 1024 || Infinity;
  if (untouched && sameSize && o.keepSmaller && r.blob.size >= it.size && fits) return { blob: it.file, w: it.w, h: it.h, kept: true, note: 'The original is already smaller, so it was kept.' };
  let { blob, note } = r;
  if (blob.size > max) note = `Could not get under ${size(max)}. This is the smallest version made.`; else if (note === 'QUALITY') note = `Quality lowered to ${r.q} to fit ${size(max)}.`; else if (note === 'SMALLER') note = `Made smaller, to ${r.w} × ${r.h}, to fit ${size(max)}.`;
  if (!note && it.note && it.kind !== 'SVG') note = it.note;
  if (o.dpi) blob = await setDpi(blob, o.format, o.dpi);
  if (it.alpha && !FORMATS[o.format].alpha) note = (note ? note + ' ' : '') + `${FORMATS[o.format].label} has no transparency, so clear areas were filled.`;
  return Results.put(it, o, { blob, w: r.w, h: r.h, q: r.q, note });
}
// The same steps on the page. Used for SVG, HEIC and TIFF, and when a browser has no worker canvas.
async function slowProcess(it, o, check) {
  const src = await loadSource(it); check();
  let c = resized(src, o), q = o.quality, blob = await encode(c, o.format, q, o), note = '';
  check();
  const max = o.maxKB * 1024 || Infinity, tunable = FORMATS[o.format].lossy && o.format !== 'gif' || o.format === 'png' && o.lossyPng;
  for (let round = 0; blob.size > max && round < 6; round++) {
    if (tunable) {
      let lo = 10, hi = q - 1, best = null;
      for (let i = 0; i < (o.format === 'avif' ? 4 : 6) && lo <= hi; i++) {
        const m = lo + hi >> 1, b = await encode(c, o.format, m, o); check();
        if (b.size <= max) { best = { b, m }; lo = m + 1; } else { hi = m - 1; if (b.size < blob.size) blob = b; }
      }
      if (best) { blob = best.b; q = best.m; note = 'QUALITY'; break; }
    }
    if (!o.shrink || Math.max(c.width, c.height) < 64) break;
    const k = clamp(Math.sqrt(max / blob.size) * .97, .3, .9), n = scaleTo(c, c.width * k, c.height * k);
    if (c !== src) free(c);
    c = n; blob = await encode(c, o.format, q, o); check();
    note = 'SMALLER';
  }
  const w = c.width, hh = c.height;
  if (c !== src) free(c);
  return { blob, w, h: hh, q, note };
}
