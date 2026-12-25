import { ALPHA_KINDS, type Kind } from '../core/formats';
import { canvas, type Drawable, type Pic } from './canvas';
import { scaleTo } from './resize';

/** What the app needs to know about a picture without keeping it open. */
export interface Look {
  /** It has see-through parts. */
  alpha: boolean;
  /** Flat artwork, such as a logo or screenshot, rather than a photo. */
  graphic: boolean;
  /** A 64-step fingerprint for finding duplicates. */
  look: number[];
  /** Average colour. */
  tone: [number, number, number];
}

/** Makes a small picture and reads it. */
export function lookAt(c: Drawable, kind: Kind, edited: boolean): { thumb: Pic; look: Look } {
  const s = Math.min(1, 320 / Math.max(c.width, c.height));
  const t = scaleTo(c, Math.max(1, c.width * s), Math.max(1, c.height * s), true);
  const d = t.x.getImageData(0, 0, t.width, t.height).data;
  let clear = 0;
  let flat = 0;
  let near = 0;
  const seen = new Set<number>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 250) clear++;
    seen.add(((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3));
    if (i && Math.abs(d[i] - d[i - 4]) + Math.abs(d[i + 1] - d[i - 3]) + Math.abs(d[i + 2] - d[i - 2]) < 3) flat++;
    near++;
  }
  const g = canvas(9, 8, true);
  g.x.fillStyle = '#fff';
  g.x.fillRect(0, 0, 9, 8);
  g.x.drawImage(t, 0, 0, 9, 8);
  const p = g.x.getImageData(0, 0, 9, 8).data;
  const lum = (i: number) => p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11;
  const look: number[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) look.push(lum(y * 9 + x) > lum(y * 9 + x + 1) ? 1 : 0);
  const tone: Look['tone'] = [0, 0, 0];
  for (let i = 0; i < 72; i++) for (let k = 0; k < 3; k++) tone[k] += p[i * 4 + k] / 72;
  return {
    thumb: t,
    look: {
      alpha: (ALPHA_KINDS.has(kind) || edited) && clear > 0,
      graphic: flat / near > 0.72 && seen.size < 900,
      look,
      tone,
    },
  };
}
