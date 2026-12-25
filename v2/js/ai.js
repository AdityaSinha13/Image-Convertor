'use strict';
/* AI Lab: real neural networks run on this device with ONNX Runtime. Nothing is sent anywhere. */

const MODELS = {
  'cut-small': { label: 'Fast', name: 'U²-Net small', mb: 2.3, mem: '300 MB', files: ['cut-small'] },
  'cut-large': { label: 'Better edges', name: 'Silueta (U²-Net)', mb: 44, mem: '700 MB', files: ['cut-large-1', 'cut-large-2', 'cut-large-3'] },
  restore: { name: 'Real-ESRGAN general x4v3', mb: 4.9, mem: '500 MB for each worker', files: ['restore'] },
  'select-image': { name: 'MobileSAM image encoder', mb: 16.5, mem: '900 MB', files: ['select-image'] },
  'select-click': { name: 'MobileSAM click decoder', mb: 8.4, mem: '300 MB', files: ['select-click'] },
};
// Several threads need an isolated page, which the offline helper (sw.js) provides on a website. Elsewhere the model uses one.
const AI = {
  pools: {}, stats: {},
  get threads() { return globalThis.crossOriginIsolated && !AI.oneThread ? clamp(Machine.cores, 1, 4) : 1; },
  note(name, k, v) { const s = AI.stats[name] ||= { loadMs: 0, runMs: 0, runs: 0, threads: 1 }; if (k === 'run') { s.runs++; s.runMs = v; } else s[k] = v; emit('ai', name); },
  pool(name, want, tick) {
    const p = AI.pools[name] ||= { workers: [] }, m = MODELS[name], text = `Loading the ${m.name} model, ${m.mb} MB`; clearTimeout(p.idle);
    p.load ||= (async () => {
      const t0 = performance.now();   // shared by everyone who asks while it is loading
      let step = 0; const steps = m.files.length + 1, say1 = () => p.tell?.(text, step / steps); await loadScript('vendor/ai-runtime.js'); step++; say1();
      for (const f of m.files) { await loadScript(`vendor/ai-${f}.js`); step++; say1(); }
      p.bytes = await bytesOf(m.files.map(f => Models[f]).join('')); for (const f of m.files) { delete Models[f]; delete scripts[`vendor/ai-${f}.js`]; }
      if (!AI.wasm) { const w = await bytesOf(Vendor.ortWasm); if (!AI.wasm) { AI.wasm = w; Vendor.ortWasm = ''; } }
      p.fetchMs = performance.now() - t0;
    })();
    if (tick && !p.bytes) { p.tell = tick; tick(text, 0); }
    // one worker starts at a time, and callers queue behind each other
    const turn = (p.turn || Promise.resolve()).then(async () => {
      await p.load;
      while (p.workers.length < want) {
        if (p.dead) throw new Stopped(); tick?.('Starting the model'); let w; const t1 = performance.now(), th = name === 'restore' ? 1 : AI.threads;      // tiles are shared between workers instead
        try { w = await AI.start(p.bytes, th); if (!p.workers.length) { AI.note(name, 'loadMs', p.fetchMs + performance.now() - t1); AI.note(name, 'threads', w.threads); } } catch { if (p.workers.length) break; throw new Known('The model could not start here. This device may be low on memory. Close other tabs and try again.'); }
        if (p.dead) { w.w.terminate(); throw new Stopped(); } p.workers.push(w);
      }
      clearTimeout(p.idle); p.idle = setTimeout(() => { if (p.workers.every(w => !w.busy)) AI.stop(name); }, 180000); return p;
    });
    p.turn = turn.catch(() => {}); turn.catch(e => { if (!(e instanceof Stopped) && AI.pools[name] === p && !p.workers.length) delete AI.pools[name]; });
    return turn;
  },
  async start(bytes, threads = 1) {
    if (threads > 1) try { return await AI.spawn(bytes, threads); } catch { AI.oneThread = true; }       // no threads here after all
    return AI.spawn(bytes, 1);
  },
  spawn(bytes, threads) {
    AI.url ??= URL.createObjectURL(new Blob([`const ort=(${Vendor.ort})();let s;ort.env.wasm.proxy=false;ort.env.logLevel='error';
      onmessage=async({data:{id,wasm,model,feeds,threads,glue}})=>{try{if(model){ort.env.wasm.numThreads=threads;if(threads>1)ort.env.wasm.wasmPaths={mjs:glue};ort.env.wasm.wasmBinary=wasm;s=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});postMessage({id});return}
      const f={};for(const [k,d,dims] of feeds)f[k]=new ort.Tensor('float32',d,dims);const r=await s.run(f),o={},t=[];for(const k in r){o[k]={data:r[k].data,dims:r[k].dims};t.push(r[k].data.buffer)}postMessage({id,r:o},t)}catch(e){postMessage({id,error:String(e&&e.message||e)})}}`], { type: 'text/javascript' }));
    const w = { w: new Worker(AI.url), calls: new Map(), n: 0, busy: 0, threads };
    w.w.onmessage = ({ data }) => { const c = w.calls.get(data.id); w.calls.delete(data.id); data.error ? c?.no(new Error(data.error)) : c?.ok(data.r); };
    w.w.onerror = e => { e.preventDefault?.(); w.calls.forEach(c => c.no(new Error('worker'))); w.calls.clear(); };
    w.send = (msg, move) => new Promise((ok, no) => { const id = ++w.n; w.calls.set(id, { ok, no }); w.w.postMessage({ id, ...msg }, move || []); });
    const wasm = AI.wasm.slice(), model = bytes.slice(); return w.send({ wasm, model, threads, glue: threads > 1 ? new URL('vendor/ai-threads.js', document.baseURI).href : '' }, [wasm.buffer, model.buffer]).then(() => w, e => { w.w.terminate(); throw e; });
  },
  stop(name) { const p = AI.pools[name]; if (!p) return; p.dead = true; clearTimeout(p.idle); p.workers.forEach(w => { w.w.terminate(); w.calls.forEach(c => c.no(new Stopped())); }); delete AI.pools[name]; },
  async run(name, feeds, tick) { const p = await AI.pool(name, 1, tick); const w = p.workers.reduce((a, b) => b.busy < a.busy ? b : a); w.busy++; const t = performance.now(); try { const r = await w.send({ feeds }, feeds.map(f => f[1].buffer)); AI.note(name, 'run', performance.now() - t); return r; } finally { w.busy--; } },
};
// Every model run is a task, so it shows in the performance monitor and never competes with a second one by accident
const aiTask = (type, par, fn) => Scheduler.add({ type, label: 'AI', group: 'ai', lane: 'ai', par, run: fn }).done;
// Upscaling leaves the page idle, so small processors use every core and larger ones keep one free
const lanes = () => clamp(Machine.cores > 4 ? Machine.cores - 1 : Machine.cores, 1, Math.min(4, Math.floor((navigator.deviceMemory || 4) / 2)));
const secs = ms => ms < 950 ? `${Math.max(.1, ms / 1000).toFixed(1)} s` : `${ms < 1e4 ? (ms / 1000).toFixed(1) : Math.round(ms / 1000)} s`, long = s => s > 90 ? `${Math.round(s / 60)} minutes` : `${Math.max(1, Math.round(s))} seconds`;

// Pixels as a planar, normalised tensor
function planar(c, mean, sd, W = c.width, H = c.height) {
  const d = c.x.getImageData(0, 0, c.width, c.height).data, t = new Float32Array(3 * W * H);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4, j = y * W + x; for (let k = 0; k < 3; k++) t[k * W * H + j] = (d[i + k] - mean[k]) / sd[k]; }
  return t;
}
const onGrey = (src, w, h) => { const s = scaleTo(src, w, h), c = canvas(w, h, true); c.x.fillStyle = '#808080'; c.x.fillRect(0, 0, w, h); c.x.drawImage(s, 0, 0); free(s); return c; };

/* Guided filter: moves the soft edge of a mask onto the real edges in the picture, which recovers hair and thin parts */
function refineMask(mask, mw, mh, src, fine) {
  const k = Math.min(1, 1400 / Math.max(src.width, src.height)), w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k)), n = w * h;
  const m = canvas(mw, mh, true), im = m.x.createImageData(mw, mh); for (let i = 0; i < mask.length; i++) { im.data[i * 4 + 3] = mask[i] * 255; } m.x.putImageData(im, 0, 0);
  const big = canvas(w, h, true); big.x.drawImage(m, 0, 0, w, h); const P = Float32Array.from({ length: n }, () => 0), md = big.x.getImageData(0, 0, w, h).data; for (let i = 0; i < n; i++) P[i] = md[i * 4 + 3] / 255;
  if (fine) {
    const g = onGrey(src, w, h), gd = g.x.getImageData(0, 0, w, h).data, I = new Float32Array(n); for (let i = 0; i < n; i++) I[i] = (gd[i * 4] * .3 + gd[i * 4 + 1] * .59 + gd[i * 4 + 2] * .11) / 255; free(g);
    const r = Math.max(2, Math.round(Math.max(w, h) / 1400 * (3 + fine * 3))), box = a => {
      const t = new Float32Array(n), o = new Float32Array(n);
      for (let y = 0; y < h; y++) { let s = 0, c = 0; const q = y * w; for (let x = 0; x < Math.min(r, w); x++) { s += a[q + x]; c++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[q + x + r]; c++; } if (x - r - 1 >= 0) { s -= a[q + x - r - 1]; c--; } t[q + x] = s / c; } }
      for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + x]; c++; } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; c++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; c--; } o[y * w + x] = s / c; } }
      return o;
    }, mul = (a, b) => a.map((v, i) => v * b[i]);
    const mI = box(I), mP = box(P), cIP = box(mul(I, P)), vI = box(mul(I, I)), A = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0; i < n; i++) { A[i] = (cIP[i] - mI[i] * mP[i]) / (vI[i] - mI[i] * mI[i] + 4e-4); B[i] = mP[i] - A[i] * mI[i]; }
    const mA = box(A), mB = box(B); for (let i = 0; i < n; i++) P[i] = clamp((mA[i] * I[i] + mB[i] - .06) / .88, 0, 1);
  }
  for (let i = 0; i < n; i++) md[i * 4 + 3] = P[i] * 255;
  const o = canvas(w, h); o.x.putImageData(new ImageData(md, w, h), 0, 0); free(m); free(big);
  return o;                                    // a canvas whose alpha is the mask
}
const cutLanes = m => AI.threads > 1 || m !== 'cut-small' ? 1 : Math.min(2, lanes());      // two photos side by side when the model has one thread each
const aiCut = (src, o, tick) => aiTask('ai-background', cutLanes(o?.model || 'cut-small'), () => cutNow(src, o, tick));
async function cutNow(src, { model = 'cut-small', fine = 1 } = {}, tick) {
  const c = onGrey(src, 320, 320), t = planar(c, [123.675, 116.28, 103.53], [58.395, 57.12, 57.375]); free(c);
  await AI.pool(model, Math.min(cutLanes(model), 1 + (AI.pools[model]?.workers.every(w => w.busy) || 0)), tick); tick?.('Finding the subject');
  const r = await AI.run(model, [['input.1', t, [1, 3, 320, 320]]]), y = Object.values(r)[0].data; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 102400; i++) { if (y[i] < lo) lo = y[i]; if (y[i] > hi) hi = y[i]; }
  if (hi < .15) throw new Known('The model found no clear subject in this image. Try selecting it by click instead.');
  const m = new Float32Array(102400); for (let i = 0; i < m.length; i++) m[i] = (y[i] - lo) / (hi - lo);
  if (!ImagePool.can) return refineMask(m, 320, 320, src, fine);
  const k = Math.min(1, 1400 / Math.max(src.width, src.height)), s = scaleTo(src, Math.max(1, Math.round(src.width * k)), Math.max(1, Math.round(src.height * k))), bmp = await createImageBitmap(s); if (s !== src) free(s);
  return (await ImagePool.run('refine', { mask: m, mw: 320, mh: 320, bmp, fine }, { move: [bmp, m.buffer] })).bmp;
}
function applyMask(src, mask, invert) {
  const c = canvas(src.width, src.height); c.x.drawImage(src, 0, 0); c.x.globalCompositeOperation = invert ? 'destination-out' : 'destination-in'; c.x.drawImage(mask, 0, 0, c.width, c.height); c.x.globalCompositeOperation = 'source-over'; return c;
}
// Shadow left on a plain backdrop, returned as black with transparency
function softShadow(src, mask) {
  const k = Math.min(1, 900 / Math.max(src.width, src.height)), w = Math.round(src.width * k), h = Math.round(src.height * k), s = scaleTo(src, w, h, true), d = s.x.getImageData(0, 0, w, h), p = d.data, m = canvas(w, h, true); m.x.drawImage(mask, 0, 0, w, h); const q = m.x.getImageData(0, 0, w, h).data, L = i => p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11, edge = [];
  for (let x = 0; x < w; x += 3) edge.push(L(x * 4), L(((h - 1) * w + x) * 4)); for (let y = 0; y < h; y += 3) edge.push(L(y * w * 4), L((y * w + w - 1) * 4));
  edge.sort((a, b) => a - b); const bg = edge[edge.length * .6 | 0] || 255;
  for (let i = 0; i < p.length; i += 4) { const a = clamp((bg - L(i)) / bg - .03, 0, .75) * (1 - q[i + 3] / 255); p[i] = p[i + 1] = p[i + 2] = 0; p[i + 3] = a * 255; }
  s.x.putImageData(d, 0, 0); free(m); return s;
}

const TILE = 240;      // larger tiles repeat fewer edge pixels; much larger ones only cost memory
/* Upscaling and restoring work on small tiles, shared between workers. d: 1 cleans noise strongly, 0 keeps texture */
const aiRestore = (src, scale, clean, tick, alive) => aiTask('ai-restore', 1, () => restoreNow(src, scale, clean, tick, alive));
async function restoreNow(src, scale, clean, tick, alive = () => true) {
  const W = src.width, H = src.height, T = TILE, P = 10, tiles = []; guard(W * scale, H * scale);
  const out = canvas(W * scale, H * scale), flat = canvas(W, H, true); flat.x.fillStyle = '#fff'; flat.x.fillRect(0, 0, W, H); flat.x.drawImage(src, 0, 0);
  for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) tiles.push([x, y]);
  const n = Math.min(lanes(), tiles.length), pool = await AI.pool('restore', n, tick); let done = 0, i = 0; const t0 = performance.now();
  tick?.(`Working on ${many(tiles.length, 'tile')}`, 0);
  await Promise.all(pool.workers.slice(0, n).map(async w => {
    for (let t; t = tiles[i++];) {
      if (!alive()) throw new Stopped();
      const [x, y] = t, x0 = Math.max(0, x - P), y0 = Math.max(0, y - P), x1 = Math.min(W, x + T + P), y1 = Math.min(H, y + T + P), w1 = x1 - x0, h1 = y1 - y0, d = flat.x.getImageData(x0, y0, w1, h1).data, N = w1 * h1, a = new Float32Array(3 * N);
      for (let j = 0; j < N; j++) { a[j] = d[j * 4] / 255; a[N + j] = d[j * 4 + 1] / 255; a[2 * N + j] = d[j * 4 + 2] / 255; }
      w.busy++; let r; try { r = await w.send({ feeds: [['x', a, [1, 3, h1, w1]], ['d', new Float32Array([clean]), []]] }, [a.buffer]); } finally { w.busy--; }
      const o = r.y.data, w4 = w1 * 4, h4 = h1 * 4, M = w4 * h4, im = new ImageData(w4, h4); for (let j = 0; j < M; j++) { im.data[j * 4] = o[j] * 255; im.data[j * 4 + 1] = o[M + j] * 255; im.data[j * 4 + 2] = o[2 * M + j] * 255; im.data[j * 4 + 3] = 255; }
      const c = canvas(w4, h4); c.x.putImageData(im, 0, 0); const tw = Math.min(T, W - x), th = Math.min(T, H - y); let s = c;
      if (scale < 4) s = scaleTo(c, w1 * scale, h1 * scale);
      out.x.drawImage(s, (x - x0) * scale, (y - y0) * scale, tw * scale, th * scale, x * scale, y * scale, tw * scale, th * scale); free(c); if (s !== c) free(s);
      done++; const left = (performance.now() - t0) / done * (tiles.length - done) / 1000; tick?.(`Tile ${done} of ${tiles.length}${done > 1 && left > 4 ? `, about ${left > 90 ? Math.round(left / 60) + ' min' : Math.round(left) + ' s'} left` : ''}`, done / tiles.length);
    }
  }));
  AI.note('restore', 'run', performance.now() - t0); AI.note('restore', 'tileMs', (performance.now() - t0) * n / tiles.length);
  free(flat); out.x.globalCompositeOperation = 'destination-in'; out.x.drawImage(src, 0, 0, out.width, out.height); out.x.globalCompositeOperation = 'source-over';   // keeps transparency
  return out;
}
/* Click to select */
const aiEmbed = (src, tick) => aiTask('ai-select', 1, () => embedNow(src, tick));
async function embedNow(src, tick) {
  const k = 1024 / Math.max(src.width, src.height), w = Math.round(src.width * k), h = Math.round(src.height * k), c = onGrey(src, w, h), t = planar(c, [123.675, 116.28, 103.53], [58.395, 57.12, 57.375], 1024, 1024); free(c);
  await AI.pool('select-image', 1, tick); tick?.('Studying the image. This happens once for each image'); const r = await AI.run('select-image', [['x', t, [1, 3, 1024, 1024]]]); return { emb: r.emb.data, k, w, h };
}
async function aiPick(e, points, tick) {
  const n = points.length + 1, xy = new Float32Array(n * 2), lab = new Float32Array(n); points.forEach((p, i) => { xy[i * 2] = p.x * e.k; xy[i * 2 + 1] = p.y * e.k; lab[i] = p.on ? 1 : 0; }); lab[n - 1] = -1;
  const q = .5, H = Math.round(e.h * q), W = Math.round(e.w * q);
  const r = await AI.run('select-click', [['image_embeddings', e.emb.slice(), [1, 256, 64, 64]], ['point_coords', xy, [1, n, 2]], ['point_labels', lab, [1, n]], ['mask_input', new Float32Array(65536), [1, 1, 256, 256]], ['has_mask_input', new Float32Array([0]), [1]], ['orig_im_size', new Float32Array([H, W]), [2]]], tick);
  return { mask: r.masks.data.map(v => 1 / (1 + Math.exp(-v * 1.5))), w: W, h: H, score: r.iou.data[0] };
}

/* ---------- Screens ---------- */
const aiNote = (...names) => h('details.more', null, h('summary', null, 'About this model'), h('div', null, names.map(n => h('p.hint', null, `${MODELS[n].name}: ${MODELS[n].mb} MB, uses about ${MODELS[n].mem} of memory while working.${AI.stats[n]?.runs ? ` Last time here: ${secs(AI.stats[n].loadMs)} to load, ${secs(AI.stats[n].runMs)} to run${AI.stats[n].threads > 1 ? ` on ${AI.stats[n].threads} threads` : ''}.` : ''}`)), h('p.hint', null, 'It runs on this device’s processor, not its graphics card. Your image is not sent anywhere.')));
function busyBox(stage, cancel) {
  const t = h('b'), p = h('progress', { max: 1, 'aria-label': 'Progress' }), box = h('div.aibusy', { role: 'status' }, icon('spin'), t, p, cancel && btn('Cancel', 'x', cancel)); stage.append(box);
  return { tick(text, v) { t.textContent = text; if (v == null) p.removeAttribute('value'); else p.value = v; }, end() { box.remove(); } };
}
const backdropCss = b => b.type === 'color' ? b.color : b.type === 'gradient' ? `linear-gradient(${b.angle}deg,${b.color},${b.color2})` : '';
function paintBackdrop(x, w, h2, b) {
  if (b.type === 'color') { x.fillStyle = b.color; x.fillRect(0, 0, w, h2); }
  if (b.type === 'gradient') { const a = (b.angle - 90) * Math.PI / 180, L = Math.abs(w * Math.cos(a)) + Math.abs(h2 * Math.sin(a)), g = x.createLinearGradient(w / 2 - Math.cos(a) * L / 2, h2 / 2 - Math.sin(a) * L / 2, w / 2 + Math.cos(a) * L / 2, h2 / 2 + Math.sin(a) * L / 2); g.addColorStop(0, b.color); g.addColorStop(1, b.color2); x.fillStyle = g; x.fillRect(0, 0, w, h2); }
  if (b.type === 'image' && b.img) { const k = Math.max(w / b.img.width, h2 / b.img.height); x.drawImage(b.img, (w - b.img.width * k) / 2, (h2 - b.img.height * k) / 2, b.img.width * k, b.img.height * k); }
}
function cutResult(root, src, S) {   // subject on the chosen background
  const c = canvas(src.width, src.height); paintBackdrop(c.x, c.width, c.height, S.back);
  if (S.keepShadow) { const s = softShadow(src, S.mask); c.x.drawImage(s, 0, 0, c.width, c.height); free(s); }
  const cut = applyMask(src, S.mask); c.x.globalAlpha = S.opacity / 100; c.x.drawImage(cut, 0, 0); c.x.globalAlpha = 1; free(cut); return c;
}
function backPanel(S, redraw) {
  const b = S.back, set = f => v => { f(v); redraw(true); };
  return [h('hr'), field('Background', select('ai-b', [['none', 'Transparent'], ['color', 'Colour'], ['gradient', 'Gradient'], ['image', 'Picture']], b.type, set(v => { b.type = v; }))),
    (b.type === 'color' || b.type === 'gradient') && colour('ai-bc', b.type === 'color' ? 'Colour' : 'From', b.color, v => { b.color = v; }, () => redraw()), b.type === 'gradient' && [colour('ai-bd', 'To', b.color2, v => { b.color2 = v; }, () => redraw()), slider('ai-ba', 'Angle', 0, 360, b.angle, null, v => { b.angle = v; redraw(); }, v => v + '°')],
    b.type === 'image' && btn(b.img ? 'Change picture' : 'Choose picture', 'plus', () => pickFiles(false, async l => { try { await l[0].ready; b.img = copyCanvas(await loadSource(l[0])); redraw(true); } catch (e) { toast(explain(e)); } }), '', { id: 'ai-bi' }),
    slider('ai-o', 'Subject opacity', 10, 100, S.opacity, null, v => { S.opacity = v; redraw(); }, v => v + '%')];
}
const newBack = () => ({ type: 'none', color: '#ffffff', color2: '#c9d3ee', angle: 180, img: null });
const saveRow = (S, name, make) => h('div.act', null, btn('Download', 'down', async () => { try { const c = make(), f = S.back?.type && S.back.type !== 'none' ? 'jpg' : 'png'; await saveFile(cleanName(name) + '.' + f, await encode(c, f, 93)); } catch (e) { toast(explain(e)); } }, 'pri', { id: 'ai-save', disabled: !S.ready }),
  btn('Add to workspace', 'plus', async () => { try { const c = make(), f = S.back?.type && S.back.type !== 'none' ? 'jpg' : 'png'; addResult(await encode(c, f, 95), name, f); } catch (e) { toast(explain(e)); } }, '', { id: 'ai-add', disabled: !S.ready }),
  btn('Open in Design', 'layers', async () => { try { const c = make(); const [it] = addFiles([new File([await encode(c, 'png')], cleanName(name) + '.png', { type: 'image/png' })], true); await it.ready; openDesignWith([it]); } catch (e) { toast(explain(e)); } }, '', { id: 'ai-dz', disabled: !S.ready }));

views['ai-cut'] = root => singleTool(root, 'Drop a photo to remove its background', 'A neural network finds the subject. It works on people, products, animals and most clear subjects.', ({ it, src, stage, bar, panel }) => {
  const S = { back: newBack(), opacity: 100, keepShadow: false, fine: 1, model: aiMem.model, ready: false, mask: null }; let run = 0, dead = false;
  const show2 = () => { const k = Math.min(1, 1500 / Math.max(src.width, src.height)), c = S.ready ? cutResult(root, src, S) : src, v = scaleTo(c, c.width * k, c.height * k); if (c !== src) free(c); v.setAttribute('aria-hidden', 'true'); stage.replaceChildren(h('div.fit', { style: `--ar:${v.width / v.height};--w:${Math.max(320, v.width)}px` }, v)); };
  const draw = () => {
    fill(bar, h('p.sizeinfo', null, `${src.width} × ${src.height}`), h('span.grow'), S.ready && btn('Compare', 'cmp', () => dialog('Before and after', zoomBox(compareView(copyCanvas(src), cutResult(root, src, S), 'Original', 'Cut out')), [], 'wide')));
    fill(panel, h('div.opts', null, h('div.field', null, h('span.lab', null, 'Model'), segments('ai-m', 'Model', [['cut-small', `Fast, ${MODELS['cut-small'].mb} MB`], ['cut-large', `Better, ${MODELS['cut-large'].mb} MB`]], S.model, v => { S.model = aiMem.model = v; draw(); }), h('p.hint', null, 'Fast can lose parts of dark or busy photos. Better takes longer to load.')),
      btn(S.ready ? 'Run again' : 'Remove background', 'spark', go, S.ready ? '' : 'pri', { id: 'ai-go' }),
      S.ready && [slider('ai-f', 'Fine detail', 0, 3, S.fine, null, v => { S.fine = v; go(); }, v => ['Off', 'Normal', 'Hair', 'Very fine'][v]), toggle('ai-sh', 'Keep the soft shadow', S.keepShadow, v => { S.keepShadow = v; show2(); }, 'Best on a light, plain backdrop'), backPanel(S, full => { if (full) draw(); show2(); }), h('p.hint', null, 'Something missing or left over? Select object lets you pick parts by click, and Background has an erase and restore brush.')], aiNote(S.model)),
      saveRow(S, it.name + '-cutout', () => cutResult(root, src, S)));
  };
  async function go() { const my = ++run, b = busyBox(stage, () => { run++; AI.stop(S.model); b.end(); }); $('ai-go').disabled = true; try { const m = await aiCut(src, S, b.tick); if (my === run && !dead) { S.mask = m; S.ready = true; } } catch (e) { if (!(e instanceof Stopped) && !dead) toast(explain(e)); } if (dead) return; b.end(); draw(); show2(); }
  draw(); show2(); return () => { dead = true; run++; };
});
const aiMem = { model: 'cut-small', scale: 2, clean: 50, embeds: new Map() };

views['ai-select'] = root => singleTool(root, 'Drop an image to select an object', 'Click anything in the picture and the model outlines it for you.', ({ it, src, stage, bar, panel }) => {
  const S = { back: newBack(), opacity: 100, points: [], add: true, ready: false, mask: null, mode: 'keep' }; let e = null, dead = false, run = 0;
  const k = Math.min(1, 1500 / Math.max(src.width, src.height)), view = canvas(src.width * k, src.height * k, true), small = scaleTo(src, view.width, view.height), fit = h('div.fit.pickfit', { style: `--ar:${src.width / src.height};--w:${Math.max(320, view.width)}px` }, view);
  view.tabIndex = 0; view.setAttribute('role', 'img'); view.setAttribute('aria-label', 'Picture. Click an object to select it.');
  const paint = () => {
    const x = view.x; x.clearRect(0, 0, view.width, view.height); x.drawImage(small, 0, 0);
    if (S.mask) { x.save(); const t = canvas(view.width, view.height); t.x.fillStyle = '#4b40e0'; t.x.fillRect(0, 0, t.width, t.height); t.x.globalCompositeOperation = 'destination-in'; t.x.drawImage(S.mask, 0, 0, t.width, t.height); x.globalAlpha = .5; x.drawImage(t, 0, 0); x.restore(); free(t); }
    for (const p of S.points) { x.beginPath(); x.arc(p.x * k, p.y * k, 7, 0, 7); x.fillStyle = p.on ? '#1fae6b' : '#e0364f'; x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); }
  };
  const result = () => { if (S.mode === 'keep') { S.keepShadow = false; return cutResult(root, src, S); } if (S.mode === 'remove') return applyMask(src, S.mask, true); const c = canvas(src.width, src.height), g = copyCanvas(src); adjustPixels(g, { ...NO_ADJUST, gray: 100 }); c.x.drawImage(g, 0, 0); free(g); const o = applyMask(src, S.mask); c.x.drawImage(o, 0, 0); free(o); return c; };
  async function pick() {
    if (!S.points.length) { S.mask = null; S.ready = false; paint(); draw(); return; }
    const my = ++run, b = busyBox(stage, null); try { const r = await aiPick(e, S.points, b.tick); if (my === run && !dead) { S.mask = refineMask(r.mask, r.w, r.h, src, 0); S.ready = true; S.score = r.score; } } catch (x) { if (!dead && !(x instanceof Stopped)) toast(explain(x)); } b.end(); if (!dead) { paint(); draw(); }
  }
  view.addEventListener('click', ev => { if (!e) return; const r = view.getBoundingClientRect(); S.points.push({ x: (ev.clientX - r.left) / r.width * src.width, y: (ev.clientY - r.top) / r.height * src.height, on: ev.altKey ? false : S.add }); paint(); pick(); });
  const draw = () => {
    fill(bar, iconBtn('Undo last point', 'undo', () => { S.points.pop(); pick(); }, { disabled: !S.points.length }), btn('Clear', null, () => { S.points = []; pick(); }, '', { disabled: !S.points.length }), h('span.grow'), h('p.sizeinfo', null, S.points.length ? many(S.points.length, 'point') : e ? 'Click an object' : ''));
    fill(panel, h('div.opts', null, h('div.field', null, h('span.lab', null, 'Next click'), segments('as-a', 'Next click', [['add', 'Adds'], ['cut', 'Takes away']], S.add ? 'add' : 'cut', v => { S.add = v === 'add'; })), h('p.hint', null, 'Start with one click in the middle of the object. Add clicks for missed parts, or take away what should not be there.'),
      S.ready && [field('Then', select('as-m', [['keep', 'Keep only this object'], ['remove', 'Cut this object out, leaving a hole'], ['pop', 'Keep its colour, grey the rest']], S.mode, v => { S.mode = v; draw(); })), S.mode === 'keep' && backPanel(S, full => { if (full) draw(); }), btn('Preview result', 'eye', () => { const c = result(); dialog('Result', zoomBox(h('div.cmp', { style: `--ar:${c.width / c.height};--w:${c.width}px` }, c)), [], 'wide'); }, '', { id: 'as-p' })], aiNote('select-image', 'select-click')), saveRow({ ...S, back: S.mode === 'pop' ? { type: 'color' } : S.mode === 'keep' ? S.back : null }, it.name + '-object', result));
  };
  fill(stage, fit); paint(); draw();
  (async () => { const b = busyBox(stage, null); try { const key = it.id + '-' + (it.rev || 0); e = aiMem.embeds.get(key) || await aiEmbed(src, b.tick); aiMem.embeds.set(key, e); if (aiMem.embeds.size > 3) aiMem.embeds.delete(aiMem.embeds.keys().next().value); } catch (x) { if (!dead) toast(explain(x)); } b.end(); if (!dead) draw(); })();
  return () => { dead = true; run++; free(small); };
});

const restoreView = up => root => singleTool(root, up ? 'Drop an image to enlarge it' : 'Drop an image to clean it up', up ? 'A super-resolution network adds plausible detail as it enlarges.' : 'Reduces noise, JPG blocks and softness while keeping the same size.', ({ it, src, stage, bar, panel }) => {
  const S = { ready: false, scale: aiMem.scale, clean: up ? 50 : 80, cap: 1.2 }; let out = null, dead = false, run = 0; const mp = src.width * src.height / 1e6;
  const show2 = () => { fill(stage, out ? zoomBox(compareView(scaleTo(src, out.width, out.height), copyCanvas(out), 'Before', 'After')) : (() => { const k = Math.min(1, 1400 / Math.max(src.width, src.height)), v = scaleTo(src, src.width * k, src.height * k); v.setAttribute('aria-hidden', 'true'); return h('div.fit', { style: `--ar:${v.width / v.height};--w:${Math.max(320, v.width)}px` }, v); })()); };
  const inputMp = () => up ? mp : Math.min(mp, S.cap), tiles = () => Math.ceil(inputMp() * 1e6 / TILE ** 2), tooBig = () => up && (mp * S.scale ** 2 * 1e6 > Math.min(LIMITS.pixels, 1e8) || mp > 6);
  const draw = () => {
    fill(bar, h('p.sizeinfo', null, `${src.width} × ${src.height}${out ? ` to ${out.width} × ${out.height}` : ''}`));
    fill(panel, h('div.opts', null, up && h('div.field', null, h('span.lab', null, 'Enlarge'), segments('au-s', 'Enlarge', [['2', '2 times'], ['4', '4 times']], String(S.scale), v => { S.scale = aiMem.scale = +v; draw(); }), h('p.hint', null, `Result: ${src.width * S.scale} × ${src.height * S.scale}`)),
      slider('au-c', 'Noise removal', 0, 100, S.clean, null, v => { S.clean = v; }, v => v < 25 ? 'Light' : v < 70 ? 'Medium' : 'Strong'),
      !up && mp > .5 && field('Working size', select('au-w', [['0.5', 'Quick'], ['1.2', 'Balanced'], ['3', 'Detailed'], ['12', 'Full size, slowest']], String(S.cap), v => { S.cap = +v; draw(); }), 'Large photos are cleaned at a smaller size, then returned to full size.'),
      tooBig() ? h('p.note', null, mp > 6 ? 'This image is already large. Enlarging is for images up to 6 megapixels.' : 'The result would be too large for a browser. Choose 2 times.') : h('p.hint', null, `${many(tiles(), 'tile')} of work. ${AI.stats.restore?.tileMs ? `At the speed of the last run, about ${long(tiles() * AI.stats.restore.tileMs / lanes() / 1000)}.` : tiles() > 12 ? 'This can take minutes on a slower device. The time left shows once it starts.' : 'The time left shows once it starts.'}`),
      btn(out ? 'Run again' : up ? 'Enlarge' : 'Clean up', 'spark', go, out ? '' : 'pri', { id: 'ai-go', disabled: tooBig() }), h('p.note', null, up ? 'The added detail is a best guess, not recovered fact. Check text, faces and product markings before you use it.' : 'Fine texture can look smoother. Check text and faces before you use it.'), aiNote('restore')), saveRow(S, it.name + (up ? `-${S.scale}x` : '-clean'), () => copyCanvas(out)));
  };
  async function go() {
    const my = ++run, b = busyBox(stage, () => { run++; AI.stop('restore'); }); $('ai-go').disabled = true;
    try { const k = Math.min(1, Math.sqrt(inputMp() / mp)), s = k < 1 ? scaleTo(src, src.width * k, src.height * k) : src, r = await aiRestore(s, up ? S.scale : k < .6 ? 4 : 2, S.clean / 100, b.tick, () => my === run && !dead); if (s !== src) free(s); if (my !== run || dead) return; out = up ? r : scaleTo(r, src.width, src.height); if (!up) free(r); S.ready = true; } catch (e) { if (!(e instanceof Stopped) && !dead) toast(explain(e)); }
    if (dead) return; b.end(); show2(); draw();
  }
  draw(); show2(); return () => { dead = true; if (run) { run++; } };
});
views['ai-upscale'] = restoreView(true); views['ai-enhance'] = restoreView(false);
