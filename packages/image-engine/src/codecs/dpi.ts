import type { Format } from '../core/formats';
import { crc32 } from '../core/zip';

function* pngParts(b: Uint8Array): Generator<{ type: string; at: number; end: number }> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let p = 8; p + 12 <= b.length;) {
    const n = v.getUint32(p);
    if (p + 12 + n > b.length) break;
    yield { type: String.fromCharCode(...b.subarray(p + 4, p + 8)), at: p, end: p + 12 + n };
    p += 12 + n;
  }
}

/** Print resolution written into JPG and PNG headers. It changes the printed size, not the pixels. */
export async function setDpi(blob: Blob, format: Format, dpi: number): Promise<Blob> {
  if (!dpi || (format !== 'jpg' && format !== 'png')) return blob;
  const b = new Uint8Array(await blob.arrayBuffer());
  const type = blob.type;
  const hi = dpi >> 8;
  const lo = dpi & 255;
  if (format === 'jpg') {
    if (b[2] === 0xff && b[3] === 0xe0) {
      b[13] = 1;
      b[14] = b[16] = hi;
      b[15] = b[17] = lo;
      return new Blob([b], { type });
    }
    const jfif = new Uint8Array([255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, hi, lo, hi, lo, 0, 0]);
    return new Blob([b.subarray(0, 2), jfif, b.subarray(2)], { type });
  }
  const out: BlobPart[] = [b.subarray(0, 8)];
  for (const s of pngParts(b)) {
    if (s.type === 'pHYs') continue;
    out.push(b.subarray(s.at, s.end));
    if (s.type !== 'IHDR') continue;
    const c = new Uint8Array(21);
    const v = new DataView(c.buffer);
    const perMetre = Math.round(dpi / 0.0254);
    v.setUint32(0, 9);
    c.set([112, 72, 89, 115], 4); // pHYs
    v.setUint32(8, perMetre);
    v.setUint32(12, perMetre);
    c[16] = 1;
    v.setUint32(17, await crc32(new Blob([c.subarray(4, 17)])));
    out.push(c);
  }
  return new Blob(out, { type });
}
