import type { Kind } from '../core/formats';

/** Identifies a file by its bytes. The name is trusted only to tell a plain XML file from an SVG. */
export async function sniff(f: Blob & { name?: string }): Promise<Kind> {
  const b = new Uint8Array(await f.slice(0, 1024).arrayBuffer());
  const s = String.fromCharCode(...b);
  if (s.startsWith('\x89PNG\r\n')) return 'PNG';
  if (s.startsWith('\xff\xd8\xff')) return 'JPG';
  if (s.startsWith('GIF8')) return 'GIF';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'WebP';
  if (s.startsWith('II*\0') || s.startsWith('MM\0*')) return 'TIFF';
  if (s.slice(4, 8) === 'ftyp') {
    const t = s.slice(8, 64);
    return /avi[fs]/.test(t) ? 'AVIF' : /hei|hev|mif1|msf1/.test(t) ? 'HEIC' : 'video';
  }
  if (s.startsWith('BM') && b[14] >= 12) return 'BMP';
  if (s.startsWith('\0\0\x01\0')) return 'ICO';
  if (s.startsWith('%PDF')) return 'PDF';
  if (/<svg[\s>]/i.test(s) || (/\.svg$/i.test(f.name ?? '') && /^[\s\ufeff\xef\xbb\xbf]*</.test(s))) return 'SVG';
  return '';
}

/** Pixel size from the header, so an oversized image is refused before it is decoded. */
export async function headerSize(f: Blob, kind: Kind): Promise<[number, number] | null> {
  const head = new Uint8Array(await f.slice(0, kind === 'JPG' ? 1048576 : 64).arrayBuffer());
  const v = new DataView(head.buffer);
  const n = head.length;
  try {
    if (kind === 'PNG') return [v.getUint32(16), v.getUint32(20)];
    if (kind === 'GIF') return [v.getUint16(6, true), v.getUint16(8, true)];
    if (kind === 'BMP') return [Math.abs(v.getInt32(18, true)), Math.abs(v.getInt32(22, true))];
    if (kind === 'WebP') {
      const t = String.fromCharCode(...head.slice(12, 16));
      if (t === 'VP8X') return [1 + (v.getUint32(24, true) & 0xffffff), 1 + (v.getUint32(27, true) & 0xffffff)];
      if (t === 'VP8 ') return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
      if (t === 'VP8L') {
        const x = v.getUint32(21, true);
        return [1 + (x & 0x3fff), 1 + ((x >>> 14) & 0x3fff)];
      }
    }
    if (kind === 'JPG')
      for (let p = 2; p + 9 < n;) {
        if (head[p] !== 0xff) {
          p++;
          continue;
        }
        const m = head[p + 1];
        if (m === 0xff) {
          p++;
          continue;
        }
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [v.getUint16(p + 7), v.getUint16(p + 5)];
        p += 2 + (m === 1 || (m >= 0xd0 && m <= 0xd8) ? 0 : v.getUint16(p + 2));
      }
  } catch {
    /* short or odd header: the decoder decides */
  }
  return null;
}

function gifFrames(b: Uint8Array): number {
  let p = 13;
  let n = 0;
  if (b[10] & 128) p += 3 << ((b[10] & 7) + 1);
  while (p < b.length) {
    const t = b[p++];
    if (t === 0x2c) {
      n++;
      const f = b[p + 8];
      p += 9;
      if (f & 128) p += 3 << ((f & 7) + 1);
      p++;
    } else if (t === 0x21) p++;
    else break;
    while (p < b.length && b[p]) p += b[p] + 1;
    p++;
  }
  return n;
}

function webpFrames(b: Uint8Array): number {
  const v = new DataView(b.buffer);
  let n = 0;
  for (let p = 12; p + 8 <= b.length;) {
    if (v.getUint32(p) === 0x414e4d46) n++;
    const z = v.getUint32(p + 4, true);
    p += 8 + z + (z & 1);
  }
  return n;
}

export async function frameCount(file: Blob, kind: Kind): Promise<number> {
  if (kind === 'GIF' || kind === 'WebP') {
    const b = new Uint8Array(await file.arrayBuffer());
    return kind === 'GIF' ? gifFrames(b) : webpFrames(b);
  }
  if (kind === 'PNG')
    return /acTL/.test(String.fromCharCode(...new Uint8Array(await file.slice(0, 512).arrayBuffer()))) ? 2 : 1;
  if (kind === 'AVIF') return (await file.slice(8, 12).text()) === 'avis' ? 2 : 1;
  return 1;
}

/** What to tell the person about an animated file. Empty for a still picture. */
export function framesNote(kind: Kind, frames: number): string {
  if (!(frames > 1)) return '';
  if (kind === 'PNG') return 'This PNG is animated. Changes apply to its first frame only.';
  if (kind === 'AVIF') return 'First frame only. This AVIF is animated.';
  return `First frame only. This ${kind} has ${frames} frames.`;
}
