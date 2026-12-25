import type { Pic } from './canvas';

/** Every value runs from -100 to 100. Zero leaves the picture as it is. */
export interface Adjustments {
  exposure: number;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  gray: number;
  sepia: number;
  sharpen: number;
  blur: number;
  tint: number;
  vignette: number;
}

export const NO_ADJUST: Readonly<Adjustments> = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  gray: 0,
  sepia: 0,
  sharpen: 0,
  blur: 0,
  tint: 0,
  vignette: 0,
};

/**
 * Look-up tables for exposure, brightness, contrast, warmth and tint,
 * and a matrix for saturation, grey and sepia.
 */
export function toneTables(a: Adjustments) {
  const ex = 2 ** (a.exposure / 50);
  const br = a.brightness * 1.1;
  const co = a.contrast >= 0 ? 1 + a.contrast / 60 : 1 + a.contrast / 125;
  const lut = (k: number) => Uint8ClampedArray.from({ length: 256 }, (_, i) => (i * ex * k + br - 128) * co + 128);
  const wm = (a.warmth / 100) * 0.22;
  const tn = ((a.tint || 0) / 100) * 0.16;
  const mul = (p: number[], q: number[]) =>
    p.map(
      (_, i) => q[i % 3] * p[i - (i % 3)] + q[3 + (i % 3)] * p[i - (i % 3) + 1] + q[6 + (i % 3)] * p[i - (i % 3) + 2],
    );
  const blend = (t: number[], k: number) => [1, 0, 0, 0, 1, 0, 0, 0, 1].map((v, i) => v + (t[i] - v) * k);
  const L = [0.2126, 0.7152, 0.0722];
  const GREY = [...L, ...L, ...L];
  let m = blend(GREY, -a.saturation / 100);
  m = mul(blend(GREY, a.gray / 100), m);
  m = mul(blend([0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131], a.sepia / 100), m);
  return { R: lut(1 + wm), G: lut(1 + wm * 0.1 - tn), B: lut(1 - wm), m };
}

export function adjustPixels(c: Pic, a: Adjustments): void {
  const tone = a.exposure || a.brightness || a.contrast || a.warmth || a.tint;
  const mix = a.saturation || a.gray || a.sepia;
  if (!tone && !mix && !a.blur && !a.sharpen && !a.vignette) return;
  const { width: w, height: h } = c;
  const im = c.x.getImageData(0, 0, w, h);
  const d = im.data;
  if (tone || mix) {
    const { R, G, B, m } = toneTables(a);
    const n = d.length;
    if (mix) {
      const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = m;
      for (let i = 0; i < n; i += 4) {
        const r = R[d[i]];
        const g = G[d[i + 1]];
        const b = B[d[i + 2]];
        d[i] = m0 * r + m1 * g + m2 * b;
        d[i + 1] = m3 * r + m4 * g + m5 * b;
        d[i + 2] = m6 * r + m7 * g + m8 * b;
      }
    } else
      for (let i = 0; i < n; i += 4) {
        d[i] = R[d[i]];
        d[i + 1] = G[d[i + 1]];
        d[i + 2] = B[d[i + 2]];
      }
  }
  const long = Math.max(w, h);
  if (a.sharpen > 0) {
    const soft = blurPixels(d, w, h, Math.max(1, Math.round(long * 0.0009)));
    const k = (a.sharpen / 100) * 1.8;
    for (let i = 0; i < d.length; i += 4) {
      d[i] += (d[i] - soft[i]) * k;
      d[i + 1] += (d[i + 1] - soft[i + 1]) * k;
      d[i + 2] += (d[i + 2] - soft[i + 2]) * k;
    }
  }
  if (a.blur > 0) d.set(blurPixels(d, w, h, Math.max(1, Math.round((long * 0.012 * a.blur) / 100))));
  if (a.vignette) {
    const k = a.vignette / 100;
    const uu = Float64Array.from({ length: w }, (_, x) => (x / w - 0.5) ** 2);
    for (let y = 0, i = 0; y < h; y++) {
      const vv = (y / h - 0.5) ** 2;
      for (let x = 0; x < w; x++, i += 4) {
        let r = (Math.sqrt(uu[x] + vv) * 1.414 - 0.35) / 0.65;
        if (r <= 0) continue;
        if (r > 1) r = 1;
        const m = 1 - k * r * r * (3 - 2 * r) * 0.9;
        d[i] *= m;
        d[i + 1] *= m;
        d[i + 2] *= m;
      }
    }
  }
  c.x.putImageData(im, 0, 0);
}

/**
 * Three box blurs, close to a Gaussian. Works on see-through pictures without dark edges.
 * Columns are done in groups, which suits the memory cache.
 */
export function blurPixels(src: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray<ArrayBuffer> {
  const n = src.length;
  const a = new Uint8ClampedArray(n);
  const b = new Uint8ClampedArray(n);
  const div = 1 / (2 * r + 1);
  let clear = false;
  for (let i = 3; i < n; i += 4)
    if (src[i] < 255) {
      clear = true;
      break;
    }
  if (clear)
    for (let i = 0; i < n; i += 4) {
      const k = src[i + 3] / 255;
      a[i] = src[i] * k;
      a[i + 1] = src[i + 1] * k;
      a[i + 2] = src[i + 2] * k;
      a[i + 3] = src[i + 3];
    }
  else a.set(src);

  const rows = (from: Uint8ClampedArray, to: Uint8ClampedArray) => {
    for (let y = 0; y < h; y++) {
      const o = y * w * 4;
      const e = o + (w - 1) * 4;
      let s0 = 0;
      let s1 = 0;
      let s2 = 0;
      let s3 = 0;
      for (let i = -r; i <= r; i++) {
        const p = o + (i < 0 ? 0 : i >= w ? w - 1 : i) * 4;
        s0 += from[p];
        s1 += from[p + 1];
        s2 += from[p + 2];
        s3 += from[p + 3];
      }
      for (let x = 0, q = o; x < w; x++, q += 4) {
        to[q] = s0 * div;
        to[q + 1] = s1 * div;
        to[q + 2] = s2 * div;
        to[q + 3] = s3 * div;
        let p = q + (r + 1) * 4;
        let m = q - r * 4;
        if (p > e) p = e;
        if (m < o) m = o;
        s0 += from[p] - from[m];
        s1 += from[p + 1] - from[m + 1];
        s2 += from[p + 2] - from[m + 2];
        s3 += from[p + 3] - from[m + 3];
      }
    }
  };
  const W4 = w * 4;
  const sum = new Float64Array(W4);
  const cols = (from: Uint8ClampedArray, to: Uint8ClampedArray) => {
    sum.fill(0);
    for (let i = -r; i <= r; i++) {
      const o = (i < 0 ? 0 : i >= h ? h - 1 : i) * W4;
      for (let x = 0; x < W4; x++) sum[x] += from[o + x];
    }
    for (let y = 0; y < h; y++) {
      const o = y * W4;
      const p = Math.min(h - 1, y + r + 1) * W4;
      const m = Math.max(0, y - r) * W4;
      for (let x = 0; x < W4; x++) {
        const s = sum[x];
        to[o + x] = s * div;
        sum[x] = s + from[p + x] - from[m + x];
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    rows(a, b);
    cols(b, a);
  }
  if (clear)
    for (let i = 0; i < n; i += 4) {
      const k = a[i + 3];
      if (k && k < 255) {
        a[i] = (a[i] * 255) / k;
        a[i + 1] = (a[i + 1] * 255) / k;
        a[i + 2] = (a[i + 2] * 255) / k;
      }
    }
  return a;
}
