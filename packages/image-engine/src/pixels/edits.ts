/* Non-destructive edits: a small description of the changes, and one function that draws them. */
import { clamp } from '../core/util';
import { adjustPixels, NO_ADJUST, type Adjustments } from './adjust';
import { canvas, free, type Drawable, type Pic } from './canvas';
import { scaleTo } from './resize';

export type FilterKey = 'none' | 'clean' | 'vivid' | 'warm' | 'cool' | 'fade' | 'vintage' | 'mono' | 'noir';

export interface TextLayer {
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
  plate: string;
  font: string;
  bold: boolean;
  italic: boolean;
  opacity: number;
}

export interface Watermark {
  type: 'none' | 'text' | 'image';
  text: string;
  /** Key of a picture in `logos`. */
  logo: string;
  /** Row (t, m, b) and column (l, c, r), or 'tile'. */
  pos: string;
  size: number;
  opacity: number;
  color: string;
}

export interface Edits {
  rot: number;
  flipH: boolean;
  flipV: boolean;
  angle: number;
  keyV: number;
  keyH: number;
  crop: { x: number; y: number; w: number; h: number } | null;
  size: { w: number; h: number } | null;
  adj: Adjustments;
  filter: FilterKey;
  strength: number;
  texts: TextLayer[];
  mark: Watermark;
  radius: number;
  border: number;
  borderColor: string;
  shadow: number;
  shadowBlur: number;
  bg: string;
}

export const NO_EDITS: Readonly<Edits> = {
  rot: 0,
  flipH: false,
  flipV: false,
  angle: 0,
  keyV: 0,
  keyH: 0,
  crop: null,
  size: null,
  adj: { ...NO_ADJUST },
  filter: 'none',
  strength: 100,
  texts: [],
  mark: { type: 'none', text: '© Your name', logo: '', pos: 'br', size: 20, opacity: 60, color: '#ffffff' },
  radius: 0,
  border: 0,
  borderColor: '#ffffff',
  shadow: 0,
  shadowBlur: 40,
  bg: '',
};

export const FILTERS: Record<FilterKey, { label: string; adjust: Partial<Adjustments> }> = {
  none: { label: 'Original', adjust: {} },
  clean: { label: 'Clean', adjust: { brightness: 6, contrast: 8, saturation: 4 } },
  vivid: { label: 'Vivid', adjust: { saturation: 32, contrast: 12 } },
  warm: { label: 'Warm', adjust: { warmth: 28, saturation: 6 } },
  cool: { label: 'Cool', adjust: { warmth: -28 } },
  fade: { label: 'Fade', adjust: { contrast: -22, brightness: 9, saturation: -18 } },
  vintage: { label: 'Vintage', adjust: { sepia: 38, contrast: -8, warmth: 10 } },
  mono: { label: 'Mono', adjust: { gray: 100 } },
  noir: { label: 'Noir', adjust: { gray: 100, contrast: 34, brightness: -5 } },
};

export const freshEdits = (): Edits => structuredClone(NO_EDITS) as Edits;

/** Watermark pictures the person chose, by key. */
export const logos = new Map<string, Pic>();

export function adjustmentsOf(e: Edits): Adjustments {
  const r = { ...e.adj };
  const f = FILTERS[e.filter]?.adjust ?? {};
  for (const k of Object.keys(f) as (keyof Adjustments)[])
    r[k] = clamp((r[k] || 0) + (f[k]! * e.strength) / 100, -100, 100);
  return r;
}

const orientedSize = (w: number, h: number, e: Edits): [number, number] => (e.rot % 2 ? [h, w] : [w, h]);

/** Size of the picture itself after crop and resize, before any frame. */
export function pictureSize(w: number, h: number, e: Edits): [number, number] {
  const [ow, oh] = orientedSize(w, h, e);
  const c = e.crop ?? { w: 1, h: 1 };
  return e.size ? [e.size.w, e.size.h] : [Math.max(1, Math.round(ow * c.w)), Math.max(1, Math.round(oh * c.h))];
}

function frameOf(w: number, h: number, e: Edits) {
  const s = Math.min(w, h);
  const b = Math.round((s * e.border) / 100);
  const sh = e.shadow > 0 ? Math.round(s * (0.02 + (e.shadowBlur / 100) * 0.1)) : 0;
  return { b, sh, pad: sh ? Math.round(sh * 1.6) : 0 };
}

export function finalSize(w: number, h: number, e: Edits): [number, number] {
  const [a, b] = pictureSize(w, h, e);
  const f = frameOf(a, b, e);
  const m = 2 * (f.b + f.pad);
  return [a + m, b + m];
}

export interface RenderOptions {
  /** Draw a smaller copy, no longer than this on its longest side. */
  maxSide?: number;
  /** 'turned' applies only rotation, flips and tone, which is what cropping needs. */
  parts?: 'all' | 'turned';
  /**
   * Text and watermark that were drawn elsewhere, because workers have no page fonts.
   * null means there are none. Leave it out to draw them here.
   */
  overlay?: ImageBitmap | null;
}

/** The result is always a new canvas. The source is never drawn on. */
export function renderEdits(src: Drawable, e: Edits, options: RenderOptions = {}): Pic {
  const { maxSide = 0, parts = 'all', overlay } = options;
  const [ow, oh] = orientedSize(src.width, src.height, e);
  const full = parts === 'all';
  const crop = (full && e.crop) || { x: 0, y: 0, w: 1, h: 1 };
  if (e.keyV || e.keyH) {
    const t = canvas(ow, oh, true);
    t.x.translate(ow / 2, oh / 2);
    t.x.scale(e.flipH ? -1 : 1, e.flipV ? -1 : 1);
    t.x.rotate((e.rot * Math.PI) / 2);
    t.x.drawImage(src, -src.width / 2, -src.height / 2);
    const p = keystone(t, e.keyV, e.keyH);
    free(t);
    const r = renderEdits(p, { ...e, keyV: 0, keyH: 0, rot: 0, flipH: false, flipV: false }, options);
    if (r !== p) free(p);
    return r;
  }
  let [tw, th] = full ? pictureSize(src.width, src.height, e) : [ow, oh];
  if (maxSide && Math.max(tw, th) > maxSide) {
    const k = maxSide / Math.max(tw, th);
    tw = Math.max(1, Math.round(tw * k));
    th = Math.max(1, Math.round(th * k));
  }
  // Reduce first when the result is much smaller, so detail stays clean
  let s: Drawable = src;
  const need = Math.max(tw / (ow * crop.w), th / (oh * crop.h));
  if (need < 0.5) s = scaleTo(src, src.width * need * 1.02, src.height * need * 1.02);
  const c = canvas(tw, th, true);
  const x = c.x;
  x.scale(tw / (ow * crop.w), th / (oh * crop.h));
  x.translate(-crop.x * ow + ow / 2, -crop.y * oh + oh / 2);
  if (e.angle) {
    const a = (Math.abs(e.angle) * Math.PI) / 180;
    const z = Math.max(Math.cos(a) + (oh / ow) * Math.sin(a), Math.cos(a) + (ow / oh) * Math.sin(a));
    x.rotate((e.angle * Math.PI) / 180);
    x.scale(z, z);
  }
  x.scale(e.flipH ? -1 : 1, e.flipV ? -1 : 1);
  x.rotate((e.rot * Math.PI) / 2);
  x.drawImage(s, -src.width / 2, -src.height / 2, src.width, src.height);
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (s !== src) free(s);
  adjustPixels(c, adjustmentsOf(e));
  if (!full) return c;
  if (overlay === undefined) drawLettering(x, e, tw, th);
  else if (overlay) x.drawImage(overlay, 0, 0);
  return frame(c, e);
}

/** Text layers and the watermark, in the order they are stacked. */
export function drawLettering(x: CanvasRenderingContext2D, e: Edits, w: number, h: number): void {
  for (const t of e.texts) drawText(x, t, w, h);
  drawMark(x, e.mark, w, h);
}

const FACES: Record<string, string> = {
  sans: 'Geist,Inter,system-ui,sans-serif',
  serif: 'Georgia,"Times New Roman",serif',
  mono: 'ui-monospace,Consolas,Menlo,monospace',
  hand: '"Segoe Print","Bradley Hand",cursive',
  heavy: 'Impact,"Arial Black",sans-serif',
};

export function textBox(x: CanvasRenderingContext2D, t: TextLayer, w: number, h: number) {
  const px = Math.max(4, (h * t.size) / 100);
  x.font = `${t.italic ? 'italic ' : ''}${t.bold ? 700 : 400} ${px}px ${FACES[t.font] ?? 'sans-serif'}`;
  const lines = t.text.split('\n');
  const tw = Math.max(1, ...lines.map((l) => x.measureText(l).width));
  const th = lines.length * px * 1.2;
  return { px, lines, w: tw, h: th, left: t.x * w - tw / 2, top: t.y * h - th / 2 };
}

function drawText(x: CanvasRenderingContext2D, t: TextLayer, w: number, h: number): void {
  x.save();
  const b = textBox(x, t, w, h);
  x.globalAlpha = t.opacity / 100;
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  if (t.plate) {
    const p = b.px * 0.35;
    x.fillStyle = t.plate;
    x.beginPath();
    roundRect(x, b.left - p, b.top - p * 0.6, b.w + 2 * p, b.h + 1.2 * p, b.px * 0.2);
    x.fill();
  }
  x.fillStyle = t.color;
  b.lines.forEach((l, i) => x.fillText(l, t.x * w, b.top + (i + 0.5) * b.px * 1.2));
  x.restore();
}

function drawMark(x: CanvasRenderingContext2D, m: Watermark, w: number, h: number): void {
  const logo = m.type === 'image' ? logos.get(m.logo) : undefined;
  if (m.type === 'none' || (m.type === 'text' && !m.text.trim()) || (m.type === 'image' && !logo)) return;
  x.save();
  x.globalAlpha = m.opacity / 100;
  const gap = Math.min(w, h) * 0.04;
  const mw = (w * m.size) / 100;
  let mh: number;
  let put: (a: number, b: number) => void;
  if (logo) {
    mh = (mw * logo.height) / logo.width;
    put = (a, b) => x.drawImage(logo, a, b, mw, mh);
  } else {
    x.font = '600 100px Geist,Inter,system-ui,sans-serif';
    const px = (100 * mw) / x.measureText(m.text).width;
    x.font = `600 ${px}px Geist,Inter,system-ui,sans-serif`;
    mh = px * 1.1;
    x.textBaseline = 'middle';
    x.fillStyle = m.color;
    put = (a, b) => x.fillText(m.text, a, b + mh / 2);
  }
  if (m.pos === 'tile') {
    x.translate(w / 2, h / 2);
    x.rotate(-Math.PI / 7);
    const R = Math.hypot(w, h) / 2;
    const dx = Math.max(mw * 1.5, 8);
    const dy = Math.max(mh * 3, dx * 0.45);
    let row = 0;
    for (let b = -R; b < R; b += dy, row++) for (let a = -R - (row % 2 ? dx / 2 : 0); a < R; a += dx) put(a, b);
  } else {
    const col = { l: gap, c: (w - mw) / 2, r: w - mw - gap }[m.pos[1]] ?? gap;
    const line = { t: gap, m: (h - mh) / 2, b: h - mh - gap }[m.pos[0]] ?? gap;
    put(col, line);
  }
  x.restore();
}

function roundRect(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, radius: number): void {
  const r = Math.min(radius, w / 2, h / 2);
  x.moveTo(a + r, b);
  x.arcTo(a + w, b, a + w, b + h, r);
  x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r);
  x.arcTo(a, b, a + w, b, r);
  x.closePath();
}

/** Rounded corners, border, shadow and backdrop. Frees the canvas it is given when it makes a new one. */
export function frame(c: Pic, e: Edits): Pic {
  const { width: w, height: h } = c;
  const f = frameOf(w, h, e);
  const r = ((Math.min(w, h) / 2) * e.radius) / 100;
  if (!f.b && !f.pad && !r && !e.bg) return c;
  let layer = c;
  if (r || f.b) {
    layer = canvas(w + 2 * f.b, h + 2 * f.b);
    const x = layer.x;
    if (f.b) {
      x.fillStyle = e.borderColor;
      x.beginPath();
      roundRect(x, 0, 0, layer.width, layer.height, r ? r + f.b : 0);
      x.fill();
    }
    // Filled as a pattern rather than clipped: some browsers clip with jagged edges off the page
    x.translate(f.b, f.b);
    x.beginPath();
    roundRect(x, 0, 0, w, h, r);
    if (f.b) {
      x.globalCompositeOperation = 'destination-out';
      x.fill();
      x.globalCompositeOperation = 'lighter';
    }
    x.fillStyle = x.createPattern(c, 'no-repeat')!;
    x.fill();
    free(c);
  }
  if (!f.pad && !e.bg) return layer;
  const out = canvas(layer.width + 2 * f.pad, layer.height + 2 * f.pad);
  const x = out.x;
  if (e.bg) {
    x.fillStyle = e.bg;
    x.fillRect(0, 0, out.width, out.height);
  }
  if (f.pad) {
    x.shadowColor = `rgba(0,0,0,${e.shadow / 100})`;
    x.shadowBlur = f.sh;
    x.shadowOffsetY = f.sh * 0.4;
  }
  x.drawImage(layer, f.pad, f.pad);
  free(layer);
  return out;
}

/** Perspective correction: straightens lines that lean together, then scales so no empty corners show. */
function keystone(c: Pic, v: number, hz: number): Pic {
  const W = c.width;
  const H = c.height;
  const a = (v / 100) * 0.9;
  const b = (hz / 100) * 0.9;
  const o = c.x.createImageData(W, H);
  const p = c.x.getImageData(0, 0, W, H).data;
  const q = o.data;
  let k = 2;
  for (const [x, y] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ])
    k = Math.min(k, 1 + a * y + b * x);
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i += 4) {
      const px = (x + 0.5) / W - 0.5;
      const py = (y + 0.5) / H - 0.5;
      const z = 1 + a * py + b * px;
      const X = clamp(((px * k) / z + 0.5) * W - 0.5, 0, W - 1.001);
      const Y = clamp(((py * k) / z + 0.5) * H - 0.5, 0, H - 1.001);
      const x0 = X | 0;
      const y0 = Y | 0;
      const f = X - x0;
      const g = Y - y0;
      const j = (y0 * W + x0) * 4;
      const r = x0 < W - 1 ? 4 : 0;
      const d = y0 < H - 1 ? W * 4 : 0;
      for (let n = 0; n < 4; n++)
        q[i + n] =
          (p[j + n] * (1 - f) + p[j + r + n] * f) * (1 - g) + (p[j + d + n] * (1 - f) + p[j + d + r + n] * f) * g;
    }
  const r = canvas(W, H, true);
  r.x.putImageData(o, 0, 0);
  return r;
}
