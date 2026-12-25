import { canvas, free, guard, type Drawable, type Pic } from './canvas';

export type Fit = 'inside' | 'pad' | 'cover' | 'stretch';
export type SizeMode = 'none' | 'max' | 'box' | 'percent';

export interface SizeOptions {
  mode: SizeMode;
  w: number;
  h: number;
  pct?: number;
  fit: Fit;
  enlarge: boolean;
  /** Fill colour for the space around a padded picture. Empty keeps it clear. */
  bg?: string;
}

/** The size of the finished picture, and where the source is drawn on it. */
export interface Plan {
  cw: number;
  ch: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/** Halves in steps for large reductions, which keeps fine detail clean in every browser. */
export function scaleTo(src: Drawable, width: number, height: number, read = false): Pic {
  let c: Drawable = src;
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  while (c.width > w * 2 && c.height > h * 2) {
    const n = canvas(c.width / 2, c.height / 2);
    n.x.drawImage(c, 0, 0, n.width, n.height);
    if (c !== src) free(c);
    c = n;
  }
  const out = canvas(w, h, read);
  out.x.drawImage(c, 0, 0, w, h);
  if (c !== src) free(c);
  return out;
}

export function planSize(sw: number, sh: number, o: SizeOptions): Plan {
  const limit = (k: number) => (o.enlarge ? k : Math.min(1, k));
  const even = (k: number): Plan => {
    const w = Math.max(1, Math.round(sw * k));
    const h = Math.max(1, Math.round(sh * k));
    return { cw: w, ch: h, dx: 0, dy: 0, dw: w, dh: h };
  };
  if (o.mode === 'percent' && (o.pct ?? 0) > 0) return even(o.pct! / 100);
  if (o.mode === 'max' && o.w > 0) return even(limit(o.w / Math.max(sw, sh)));
  if (o.mode === 'box' && (o.w > 0 || o.h > 0)) {
    const w = o.w || 0;
    const h = o.h || 0;
    if (!w || !h || o.fit === 'inside') return even(limit(Math.min(w ? w / sw : Infinity, h ? h / sh : Infinity)));
    if (o.fit === 'stretch') return { cw: w, ch: h, dx: 0, dy: 0, dw: w, dh: h };
    if (o.fit === 'pad') {
      const k = limit(Math.min(w / sw, h / sh));
      const dw = sw * k;
      const dh = sh * k;
      return { cw: w, ch: h, dx: (w - dw) / 2, dy: (h - dh) / 2, dw, dh };
    }
    // cover: fill the box and trim what is outside
    let k = Math.max(w / sw, h / sh);
    let cw = w;
    let ch = h;
    if (k > 1 && !o.enlarge) {
      cw = Math.round(w / k);
      ch = Math.round(h / k);
      k = 1;
    }
    return { cw, ch, dx: (cw - sw * k) / 2, dy: (ch - sh * k) / 2, dw: sw * k, dh: sh * k };
  }
  return { cw: sw, ch: sh, dx: 0, dy: 0, dw: sw, dh: sh };
}

export const keepsSize = (p: Plan, w: number, h: number): boolean =>
  p.cw === w && p.ch === h && p.dw === w && p.dh === h;

/** Returns the source itself when nothing has to change. */
export function resized<T extends Drawable>(src: T, o: SizeOptions): T | Pic {
  const p = planSize(src.width, src.height, o);
  if (p.cw === src.width && p.ch === src.height && p.dw === p.cw && p.dh === p.ch && !p.dx && !p.dy) return src;
  guard(p.cw, p.ch);
  const s = scaleTo(src, p.dw, p.dh);
  if (p.cw === s.width && p.ch === s.height && Math.abs(p.dx) < 1 && Math.abs(p.dy) < 1) return s;
  const c = canvas(p.cw, p.ch);
  if (o.bg) {
    c.x.fillStyle = o.bg;
    c.x.fillRect(0, 0, p.cw, p.ch);
  }
  c.x.drawImage(s, Math.round(p.dx), Math.round(p.dy));
  free(s);
  return c;
}
