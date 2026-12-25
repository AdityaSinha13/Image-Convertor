'use strict';
/* Non-destructive edits: a small description of the changes, and one function that draws them. */

const NO_ADJUST = { exposure: 0, brightness: 0, contrast: 0, saturation: 0, warmth: 0, gray: 0, sepia: 0, sharpen: 0, blur: 0, tint: 0, vignette: 0 };
const NO_EDITS = {
  rot: 0, flipH: false, flipV: false, angle: 0, keyV: 0, keyH: 0, crop: null, size: null, adj: NO_ADJUST, filter: 'none', strength: 100,
  texts: [], mark: { type: 'none', text: '© Your name', logo: '', pos: 'br', size: 20, opacity: 60, color: '#ffffff' },
  radius: 0, border: 0, borderColor: '#ffffff', shadow: 0, shadowBlur: 40, bg: '',
};
const FILTERS = {
  none: ['Original', {}], clean: ['Clean', { brightness: 6, contrast: 8, saturation: 4 }], vivid: ['Vivid', { saturation: 32, contrast: 12 }], warm: ['Warm', { warmth: 28, saturation: 6 }], cool: ['Cool', { warmth: -28 }],
  fade: ['Fade', { contrast: -22, brightness: 9, saturation: -18 }], vintage: ['Vintage', { sepia: 38, contrast: -8, warmth: 10 }], mono: ['Mono', { gray: 100 }], noir: ['Noir', { gray: 100, contrast: 34, brightness: -5 }],
};
const freshEdits = () => structuredClone(NO_EDITS);
const isEdited = e => !!e && JSON.stringify({ ...e, mark: e.mark.type === 'none' ? 0 : e.mark, strength: 0, shadowBlur: 0, borderColor: 0 }) !== JSON.stringify({ ...NO_EDITS, mark: 0, strength: 0, shadowBlur: 0, borderColor: 0 });
const logos = new Map();   // watermark pictures chosen by the person, by key

function adjustments(e) {
  const r = { ...e.adj }, f = FILTERS[e.filter]?.[1] || {};
  for (const k in f) r[k] = clamp((r[k] || 0) + f[k] * e.strength / 100, -100, 100);
  return r;
}
const orientedSize = (w, h, e) => e.rot % 2 ? [h, w] : [w, h];
// Size of the picture itself after crop and resize, before any frame
function pictureSize(w, h, e) {
  const [ow, oh] = orientedSize(w, h, e), c = e.crop || { w: 1, h: 1 };
  return e.size ? [e.size.w, e.size.h] : [Math.max(1, Math.round(ow * c.w)), Math.max(1, Math.round(oh * c.h))];
}
function frameOf(w, h, e) {
  const s = Math.min(w, h), b = Math.round(s * e.border / 100), sh = e.shadow > 0 ? Math.round(s * (.02 + e.shadowBlur / 100 * .1)) : 0;
  return { b, sh, pad: sh ? Math.round(sh * 1.6) : 0 };
}
function finalSize(w, h, e) { const [a, b] = pictureSize(w, h, e), f = frameOf(a, b, e), m = 2 * (f.b + f.pad); return [a + m, b + m]; }

// parts: 'all', or 'turned' for only rotation and flips (used while cropping)
function renderEdits(src, e, maxSide = 0, parts = 'all') {
  const [ow, oh] = orientedSize(src.width, src.height, e), full = parts === 'all', crop = full && e.crop || { x: 0, y: 0, w: 1, h: 1 };
  if (e.keyV || e.keyH) { const t = canvas(ow, oh, true); t.x.translate(ow / 2, oh / 2); t.x.scale(e.flipH ? -1 : 1, e.flipV ? -1 : 1); t.x.rotate(e.rot * Math.PI / 2); t.x.drawImage(src, -src.width / 2, -src.height / 2); const p = keystone(t, e.keyV, e.keyH); free(t); const r = renderEdits(p, { ...e, keyV: 0, keyH: 0, rot: 0, flipH: false, flipV: false }, maxSide, parts); if (r !== p) free(p); return r; }
  let [tw, th] = full ? pictureSize(src.width, src.height, e) : [ow, oh];
  if (maxSide && Math.max(tw, th) > maxSide) { const k = maxSide / Math.max(tw, th); tw = Math.max(1, Math.round(tw * k)); th = Math.max(1, Math.round(th * k)); }
  // reduce first when the result is much smaller, so detail stays clean
  let s = src; const need = Math.max(tw / (ow * crop.w), th / (oh * crop.h));
  if (need < .5) s = scaleTo(src, src.width * need * 1.02, src.height * need * 1.02);
  const c = canvas(tw, th, true), x = c.x, sx = tw / (ow * crop.w), sy = th / (oh * crop.h);
  x.scale(sx, sy); x.translate(-crop.x * ow + ow / 2, -crop.y * oh + oh / 2);
  if (e.angle) { const a = Math.abs(e.angle) * Math.PI / 180, z = Math.max(Math.cos(a) + oh / ow * Math.sin(a), Math.cos(a) + ow / oh * Math.sin(a)); x.rotate(e.angle * Math.PI / 180); x.scale(z, z); }
  x.scale(e.flipH ? -1 : 1, e.flipV ? -1 : 1); x.rotate(e.rot * Math.PI / 2);
  x.drawImage(s, -src.width / 2, -src.height / 2, src.width, src.height);
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (s !== src) free(s);
  adjustPixels(c, adjustments(e));
  if (!full) return c;
  for (const t of e.texts) drawText(x, t, tw, th);
  drawMark(x, e.mark, tw, th);
  return frame(c, e);
}
const fontOf = (t, px) => `${t.italic ? 'italic ' : ''}${t.bold ? 700 : 400} ${px}px ${({ sans: 'Geist,Inter,system-ui,sans-serif', serif: 'Georgia,"Times New Roman",serif', mono: 'ui-monospace,Consolas,Menlo,monospace', hand: '"Segoe Print","Bradley Hand",cursive', heavy: 'Impact,"Arial Black",sans-serif' })[t.font] || 'sans-serif'}`;
function textBox(x, t, w, h) {
  const px = Math.max(4, h * t.size / 100); x.font = fontOf(t, px);
  const lines = t.text.split('\n'), tw = Math.max(1, ...lines.map(l => x.measureText(l).width)), th = lines.length * px * 1.2;
  return { px, lines, w: tw, h: th, left: t.x * w - tw / 2, top: t.y * h - th / 2 };
}
function drawText(x, t, w, h) {
  x.save(); const b = textBox(x, t, w, h); x.globalAlpha = t.opacity / 100; x.textBaseline = 'middle'; x.textAlign = 'center';
  if (t.plate) { const p = b.px * .35; x.fillStyle = t.plate; x.beginPath(); roundRect(x, b.left - p, b.top - p * .6, b.w + 2 * p, b.h + 1.2 * p, b.px * .2); x.fill(); }
  x.fillStyle = t.color;
  b.lines.forEach((l, i) => x.fillText(l, t.x * w, b.top + (i + .5) * b.px * 1.2)); x.restore();
}
function drawMark(x, m, w, h) {
  const logo = m.type === 'image' && logos.get(m.logo);
  if (m.type === 'none' || m.type === 'text' && !m.text.trim() || m.type === 'image' && !logo) return;
  x.save(); x.globalAlpha = m.opacity / 100;
  const s = Math.min(w, h), gap = s * .04; let mw, mh, put;
  if (logo) { mw = w * m.size / 100; mh = mw * logo.height / logo.width; put = (a, b) => x.drawImage(logo, a, b, mw, mh); }
  else {
    x.font = `600 100px Geist,Inter,system-ui,sans-serif`; const px = 100 * (w * m.size / 100) / x.measureText(m.text).width; x.font = `600 ${px}px Geist,Inter,system-ui,sans-serif`;
    mw = w * m.size / 100; mh = px * 1.1; x.textBaseline = 'middle'; x.fillStyle = m.color; put = (a, b) => x.fillText(m.text, a, b + mh / 2);
  }
  if (m.pos === 'tile') {
    x.translate(w / 2, h / 2); x.rotate(-Math.PI / 7); const R = Math.hypot(w, h) / 2, dx = Math.max(mw * 1.5, 8), dy = Math.max(mh * 3, dx * .45);
    let row = 0; for (let b = -R; b < R; b += dy, row++) for (let a = -R - (row % 2 ? dx / 2 : 0); a < R; a += dx) put(a, b);
  } else put({ l: gap, c: (w - mw) / 2, r: w - mw - gap }[m.pos[1]], { t: gap, m: (h - mh) / 2, b: h - mh - gap }[m.pos[0]]);
  x.restore();
}
function roundRect(x, a, b, w, h, r) { r = Math.min(r, w / 2, h / 2); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function frame(c, e) {
  const w = c.width, h = c.height, f = frameOf(w, h, e), r = Math.min(w, h) / 2 * e.radius / 100;
  if (!f.b && !f.pad && !r && !e.bg) return c;
  let layer = c;
  if (r || f.b) {
    layer = canvas(w + 2 * f.b, h + 2 * f.b);
    const x = layer.x;
    if (f.b) { x.fillStyle = e.borderColor; x.beginPath(); roundRect(x, 0, 0, layer.width, layer.height, r ? r + f.b : 0); x.fill(); }
    // Filled as a pattern rather than clipped: some browsers clip with jagged edges off the page
    x.translate(f.b, f.b); x.beginPath(); roundRect(x, 0, 0, w, h, r);
    if (f.b) { x.globalCompositeOperation = 'destination-out'; x.fill(); x.globalCompositeOperation = 'lighter'; }
    x.fillStyle = x.createPattern(c, 'no-repeat'); x.fill(); free(c);
  }
  if (!f.pad && !e.bg) return layer;
  const out = canvas(layer.width + 2 * f.pad, layer.height + 2 * f.pad), x = out.x;
  if (e.bg) { x.fillStyle = e.bg; x.fillRect(0, 0, out.width, out.height); }
  if (f.pad) { x.shadowColor = `rgba(0,0,0,${e.shadow / 100})`; x.shadowBlur = f.sh; x.shadowOffsetY = f.sh * .4; }
  x.drawImage(layer, f.pad, f.pad); free(layer);
  return out;
}

/* Perspective correction: straightens lines that lean together, then scales so no empty corners show */
function keystone(c, v, hz) {
  const W = c.width, H = c.height, a = v / 100 * .9, b = hz / 100 * .9, s = c.x.getImageData(0, 0, W, H), o = c.x.createImageData(W, H), p = s.data, q = o.data, at = (x, y, k) => { const z = 1 + a * y + b * x; return [x * k / z, y * k / z]; };
  let k = 2; for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { const z = 1 + a * y + b * x; k = Math.min(k, z); }
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const [u, w] = at((x + .5) / W - .5, (y + .5) / H - .5, k), X = clamp((u + .5) * W - .5, 0, W - 1.001), Y = clamp((w + .5) * H - .5, 0, H - 1.001), x0 = X | 0, y0 = Y | 0, f = X - x0, g = Y - y0, j = (y0 * W + x0) * 4, r = x0 < W - 1 ? 4 : 0, d = y0 < H - 1 ? W * 4 : 0; for (let n = 0; n < 4; n++) q[i + n] = (p[j + n] * (1 - f) + p[j + r + n] * f) * (1 - g) + (p[j + d + n] * (1 - f) + p[j + d + r + n] * f) * g; }
  const r = canvas(W, H, true); r.x.putImageData(o, 0, 0); return r;
}

/* ---------- Pixels ---------- */
function adjustPixels(c, a) {
  const tone = a.exposure || a.brightness || a.contrast || a.warmth || a.tint, mix = a.saturation || a.gray || a.sepia;
  if (!tone && !mix && !a.blur && !a.sharpen && !a.vignette) return;
  const { width: w, height: h } = c, im = c.x.getImageData(0, 0, w, h), d = im.data;
  if (tone || mix) {
    const { R, G, B, m } = toneTables(a), n = d.length;
    if (mix) { const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = m; for (let i = 0; i < n; i += 4) { const r = R[d[i]], g = G[d[i + 1]], b = B[d[i + 2]]; d[i] = m0 * r + m1 * g + m2 * b; d[i + 1] = m3 * r + m4 * g + m5 * b; d[i + 2] = m6 * r + m7 * g + m8 * b; } }
    else for (let i = 0; i < n; i += 4) { d[i] = R[d[i]]; d[i + 1] = G[d[i + 1]]; d[i + 2] = B[d[i + 2]]; }
  }
  const long = Math.max(w, h);
  if (a.sharpen > 0) {
    const soft = blurPixels(d, w, h, Math.max(1, Math.round(long * .0009))), k = a.sharpen / 100 * 1.8;
    for (let i = 0; i < d.length; i += 4) { d[i] += (d[i] - soft[i]) * k; d[i + 1] += (d[i + 1] - soft[i + 1]) * k; d[i + 2] += (d[i + 2] - soft[i + 2]) * k; }
  }
  if (a.blur > 0) d.set(blurPixels(d, w, h, Math.max(1, Math.round(long * .012 * a.blur / 100))));
  if (a.vignette) {
    const k = a.vignette / 100, uu = Float64Array.from({ length: w }, (_, x) => (x / w - .5) ** 2);
    for (let y = 0, i = 0; y < h; y++) { const vv = (y / h - .5) ** 2; for (let x = 0; x < w; x++, i += 4) { let r = (Math.sqrt(uu[x] + vv) * 1.414 - .35) / .65; if (r <= 0) continue; if (r > 1) r = 1; const m = 1 - k * r * r * (3 - 2 * r) * .9; d[i] *= m; d[i + 1] *= m; d[i + 2] *= m; } }
  }
  c.x.putImageData(im, 0, 0);
}
// Look-up tables for exposure, brightness, contrast, warmth and tint, and a matrix for saturation, grey and sepia
function toneTables(a) {
  const ex = 2 ** (a.exposure / 50), br = a.brightness * 1.1, co = a.contrast >= 0 ? 1 + a.contrast / 60 : 1 + a.contrast / 125;
  const lut = k => Uint8ClampedArray.from({ length: 256 }, (_, i) => ((i * ex * k + br) - 128) * co + 128), wm = a.warmth / 100 * .22, tn = (a.tint || 0) / 100 * .16;
  const mul = (p, q) => p.map((_, i) => q[i % 3] * p[i - i % 3] + q[3 + i % 3] * p[i - i % 3 + 1] + q[6 + i % 3] * p[i - i % 3 + 2]);
  const blend = (t, k) => [1, 0, 0, 0, 1, 0, 0, 0, 1].map((v, i) => v + (t[i] - v) * k), L = [.2126, .7152, .0722], GR = [...L, ...L, ...L];
  let m = blend(GR, -a.saturation / 100); m = mul(blend(GR, a.gray / 100), m); m = mul(blend([.393, .769, .189, .349, .686, .168, .272, .534, .131], a.sepia / 100), m);
  return { R: lut(1 + wm), G: lut(1 + wm * .1 - tn), B: lut(1 - wm), m };
}
// Three box blurs, close to a Gaussian. Works on see-through images without dark edges. Columns are done in groups, which suits the memory cache.
function blurPixels(src, w, h, r) {
  const n = src.length, a = new Uint8ClampedArray(n), b = new Uint8ClampedArray(n), div = 1 / (2 * r + 1); let clear = false;
  for (let i = 3; i < n; i += 4) if (src[i] < 255) { clear = true; break; }
  if (clear) for (let i = 0; i < n; i += 4) { const k = src[i + 3] / 255; a[i] = src[i] * k; a[i + 1] = src[i + 1] * k; a[i + 2] = src[i + 2] * k; a[i + 3] = src[i + 3]; } else a.set(src);
  const rows = (from, to) => {
    for (let y = 0; y < h; y++) {
      const o = y * w * 4, e = o + (w - 1) * 4; let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
      for (let i = -r; i <= r; i++) { const p = o + (i < 0 ? 0 : i >= w ? w - 1 : i) * 4; s0 += from[p]; s1 += from[p + 1]; s2 += from[p + 2]; s3 += from[p + 3]; }
      for (let x = 0, q = o; x < w; x++, q += 4) { to[q] = s0 * div; to[q + 1] = s1 * div; to[q + 2] = s2 * div; to[q + 3] = s3 * div; let p = q + (r + 1) * 4, m = q - r * 4; if (p > e) p = e; if (m < o) m = o; s0 += from[p] - from[m]; s1 += from[p + 1] - from[m + 1]; s2 += from[p + 2] - from[m + 2]; s3 += from[p + 3] - from[m + 3]; }
    }
  };
  const W4 = w * 4, sum = new Float64Array(W4), cols = (from, to) => {
    sum.fill(0); for (let i = -r; i <= r; i++) { const o = (i < 0 ? 0 : i >= h ? h - 1 : i) * W4; for (let x = 0; x < W4; x++) sum[x] += from[o + x]; }
    for (let y = 0; y < h; y++) { const o = y * W4, p = Math.min(h - 1, y + r + 1) * W4, m = Math.max(0, y - r) * W4; for (let x = 0; x < W4; x++) { const s = sum[x]; to[o + x] = s * div; sum[x] = s + from[p + x] - from[m + x]; } }
  };
  for (let k = 0; k < 3; k++) { rows(a, b); cols(b, a); }
  if (clear) for (let i = 0; i < n; i += 4) { const k = a[i + 3]; if (k && k < 255) { a[i] = a[i] * 255 / k; a[i + 1] = a[i + 1] * 255 / k; a[i + 2] = a[i + 2] * 255 / k; } }
  return a;
}
