'use strict';
/* One image, start to finish, in a worker. Formats the browser cannot write go on to a codec worker without passing through the page. */

const NATIVE = new Set(['png', 'jpg', 'webp']);
const needsCodec = o => !NATIVE.has(o.format) || o.format === 'png' && o.lossyPng && pngColours(o.quality) || o.format === 'webp' && encode.noWebp;
// Pixels to a finished file, for formats the browser cannot write itself
async function writeWith(r, format, task) {
  if (r.blob) return r; const { buf, w, h: hh, q } = r; let out;
  if (format === 'png') out = await codec('png', 'encode', { buf, w, h: hh, colours: pngColours(q) }, task); else if (format === 'avif' || format === 'webp') out = await codec(format, 'encode', { buf, w, h: hh, quality: q }, task); else out = await codec(format, 'encode', { buf, w, h: hh, alpha: r.alpha }, task);
  return { blob: new Blob([out.buf], { type: FORMATS[format].mime }), w, h: hh, q, note: '' };
}
async function fastProcess(it, o, { check, task }) {
  const codecOut = needsCodec(o);
  if (!ImagePool.can || !FAST.has(it.kind) || codecOut && o.maxKB) return null;
  const e = it.edits, drawn = e && (e.texts.length || e.mark.type !== 'none'), args = { key: `${it.key || it.id}-0`, blob: it.file, edits: e, pixels: !!codecOut, o: { format: o.format, quality: o.quality, bg: o.bg, mode: o.mode, w: o.w, h: o.h, pct: o.pct, fit: o.fit, enlarge: o.enlarge, maxKB: o.maxKB, shrink: o.shrink } }, move = [];
  if (drawn) { args.overlay = await sheetOf(it); if (!args.overlay) return null; move.push(args.overlay); }
  try {
    const r = await ImagePool.run('make', args, { move, task, tick: p => task?.tick(p * (codecOut ? .4 : 1)) }); if (!codecOut) return r; check(); return await writeWith(r, o.format, task);
  } catch (x) {
    if (x instanceof Known || x instanceof Stopped) throw x; if (/NOENCODER/.test(x.message)) { encode.noWebp = true; return null; } if (/TOOBIG/.test(x.message)) throw new Known(TOO_BIG);
    if (/memory|allocation|worker stopped/i.test(x.message) && (task?.tries || 2) < 2) throw x; return null;      // the page tries once itself
  }
}

// Text needs the page's fonts, so it is drawn here on a clear sheet and laid on top in the worker. null: too large for that.
async function sheetOf(it) { const e = it.edits, [w, h2] = pictureSize(it.w, it.h, e); if (w * h2 > 4e7) return null; const c = canvas(w, h2); for (const t of e.texts) drawText(c.x, t, w, h2); drawMark(c.x, e.mark, w, h2); const b = await createImageBitmap(c); free(c); return b; }

/* Workflows: steps run in a worker, except the AI ones, which have their own. Pictures move between them without being copied. */
const AI_STEPS = new Set(['cutai', 'enhance', 'upscale']);
async function flowFast(steps, it, { alive = () => true, tick, task, out } = {}) {
  if (!ImagePool.can || !FAST.has(it.kind) || out && needsCodec(out) && out.maxKB) return null; steps = steps.filter(s => s.on !== false); let bmp = null, i = 0; const e = it.edits, sheet = e && (e.texts.length || e.mark.type !== 'none') ? await sheetOf(it) : undefined; if (sheet === null) return null; const pixels = !!(out && needsCodec(out));
  for (;;) {
    if (!alive()) { bmp?.close?.(); throw new Stopped(); } const run = []; while (i < steps.length && !AI_STEPS.has(steps[i].t)) run.push(steps[i++]);
    const last = i >= steps.length, o = last && out ? { shrink: false, maxKB: 0, ...out } : null;
    if (run.length || !bmp || o) {
      const own = bmp ? { bmp } : { key: `${it.key || it.id}-0`, blob: it.file, edits: e, overlay: sheet }, r = await ImagePool.run('flow', { ...own, steps: run, out: o, pixels: last && pixels }, { move: [bmp, !bmp && sheet].filter(Boolean), task }); bmp = null; if (o) return pixels ? writeWith(r, o.format, task) : r; bmp = r.bmp;
    }
    if (last) return bmp; const c = await runStep(bmp, steps[i++], { alive, tick }); bmp.close(); bmp = await createImageBitmap(c); free(c);
  }
}
// Saves a canvas made on the page without freezing it
async function saveCanvas(c, format, quality, bg = '') { const o = { format, quality, bg, maxKB: 0 }; if (!ImagePool.can || needsCodec(o)) return encode(c, format, quality, { bg }); const b = await createImageBitmap(c); return (await ImagePool.run('save', { bmp: b, o }, { move: [b] })).blob; }

/* Finished results, so going back to earlier settings is instant. Blobs may sit on disk, but this still keeps a ceiling. */
const Results = {
  map: new Map(), bytes: 0, hits: 0, max: 256 * 1048576,
  key: (it, o) => { const { naming, preset, ...x } = o; return `${it.key || it.id}/${it.rev || 0}/${JSON.stringify(x)}`; },
  get(it, o) { const k = this.key(it, o), r = this.map.get(k); if (!r) return null; this.map.delete(k); this.map.set(k, r); this.hits++; return { ...r }; },
  put(it, o, r) { const k = this.key(it, o); if (r.blob.size < this.max / 8) { this.map.set(k, r); this.bytes += r.blob.size; while (this.bytes > this.max || this.map.size > 600) this.drop(this.map.keys().next().value); } return { ...r }; },
  drop(k) { const r = this.map.get(k); if (r) { this.bytes -= r.blob.size; this.map.delete(k); } }, clear() { this.map.clear(); this.bytes = 0; },
};
on('removed', l => { for (const it of l) for (const k of [...Results.map.keys()]) if (k.startsWith((it.key || it.id) + '/')) Results.drop(k); });

