import { LIMITS } from '../core/config';
import { Known, TOO_BIG } from '../core/errors';

/** A canvas with its context attached. It is an ordinary canvas on the page and an OffscreenCanvas in a worker. */
export type Pic = (HTMLCanvasElement | OffscreenCanvas) & { x: CanvasRenderingContext2D };

/** Anything with a size that can be drawn. */
export type Drawable = Pic | HTMLCanvasElement | OffscreenCanvas | ImageBitmap;

export function guard(w: number, h: number): void {
  if (w > LIMITS.side || h > LIMITS.side || w * h > LIMITS.pixels) throw new Known(TOO_BIG);
}

const onPage = typeof document !== 'undefined';

export function canvas(width: number, height: number, read = false): Pic {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  guard(w, h);
  const c = (onPage ? document.createElement('canvas') : new OffscreenCanvas(w, h)) as Pic;
  if (onPage) {
    c.width = w;
    c.height = h;
  }
  const x = c.getContext('2d', read ? { willReadFrequently: true } : undefined) as CanvasRenderingContext2D | null;
  if (!x) throw onPage ? new Known(TOO_BIG) : new Error('out of memory');
  c.x = x;
  x.imageSmoothingQuality = 'high';
  return c;
}

/** Gives the memory back at once instead of waiting for the browser to notice. */
export function free(c: Drawable | null | undefined): void {
  if (!c) return;
  if ('close' in c) c.close();
  else c.width = c.height = 0;
}

export const copyCanvas = (c: Drawable): Pic => {
  const n = canvas(c.width, c.height);
  n.x.drawImage(c, 0, 0);
  return n;
};

export const rgbaOf = (c: Pic): ArrayBuffer => c.x.getImageData(0, 0, c.width, c.height).data.buffer;

export const hasAlpha = (buf: ArrayBuffer): boolean => {
  const a = new Uint8Array(buf);
  for (let i = 3; i < a.length; i += 4) if (a[i] < 255) return true;
  return false;
};

/** Page only: a canvas as a file. Falls back to the error a person can act on. */
export const canvasBlob = (c: Pic, type: string, quality?: number): Promise<Blob> =>
  'convertToBlob' in c
    ? c.convertToBlob({ type, quality })
    : new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Known(TOO_BIG))), type, quality));
