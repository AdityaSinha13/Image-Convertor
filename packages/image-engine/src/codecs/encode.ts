/* Writes a canvas to a file from the page. */
import { FORMATS, pngColours, type Format } from '../core/formats';
import { encodeBmp } from '../pixels/bmp';
import { canvas, canvasBlob, free, hasAlpha, rgbaOf, type Pic } from '../pixels/canvas';
import { codec } from '../pipeline/pool';

/** Set once a browser turns out not to write WebP itself (older Safari). The codec worker takes over. */
export const browser = { noWebp: false };

export interface EncodeOptions {
  bg?: string;
  lossyPng?: boolean;
}

export async function encode(c: Pic, format: Format, quality = 90, o: EncodeOptions = {}): Promise<Blob> {
  const info = FORMATS[format];
  const { width: w, height: h } = c;
  let src = c;
  if (!info.alpha || o.bg) {
    src = canvas(w, h);
    src.x.fillStyle = o.bg || '#ffffff';
    src.x.fillRect(0, 0, w, h);
    src.x.drawImage(c, 0, 0);
  }
  try {
    const data = await write(src, format, quality, !!o.lossyPng);
    return new Blob([data], { type: info.mime });
  } finally {
    if (src !== c) free(src);
  }
}

async function write(src: Pic, format: Format, quality: number, lossyPng: boolean): Promise<BlobPart> {
  const { mime } = FORMATS[format];
  const { width: w, height: h } = src;
  if (format === 'png') {
    const colours = lossyPng ? pngColours(quality) : 0;
    if (!colours) return canvasBlob(src, mime);
    return (await codec('png', 'encode', { buf: rgbaOf(src), w, h, colours })).buf;
  }
  if (format === 'jpg') return canvasBlob(src, mime, quality / 100);
  if (format === 'webp') {
    if (!browser.noWebp) {
      const b = await canvasBlob(src, mime, Math.min(0.99, quality / 100));
      if (b.type === mime) return b;
      browser.noWebp = true;
    }
    return (await codec('webp', 'encode', { buf: rgbaOf(src), w, h, quality })).buf;
  }
  if (format === 'avif') return (await codec('avif', 'encode', { buf: rgbaOf(src), w, h, quality })).buf;
  if (format === 'bmp') return encodeBmp(rgbaOf(src), w, h);
  const buf = rgbaOf(src);
  return (await codec(format, 'encode', { buf, w, h, alpha: hasAlpha(buf) })).buf;
}
