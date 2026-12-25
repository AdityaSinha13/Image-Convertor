import { Failure } from './failure';

export const AVATAR_BYTES = 100 * 1024;
const SIDE = 512;

function size(b: Buffer): { type: 'image/png' | 'image/jpeg' | 'image/webp'; w: number; h: number } | null {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47 && b.toString('latin1', 12, 16) === 'IHDR')
    return { type: 'image/png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.length > 30) {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return { type: 'image/webp', w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
    if (kind === 'VP8 ') return { type: 'image/webp', w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return { type: 'image/webp', w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
  if (b.length > 4 && b.readUInt16BE(0) === 0xffd8) {
    for (let at = 2; at + 9 < b.length && b[at] === 0xff; at += 2 + b.readUInt16BE(at + 2)) {
      const marker = b[at + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { type: 'image/jpeg', w: b.readUInt16BE(at + 7), h: b.readUInt16BE(at + 5) };
    }
  }
  return null;
}

/** Decides from the content what a picture is. The name and type that came with it are never looked at. */
export function readPicture(b: Buffer) {
  if (b.length > AVATAR_BYTES) throw new Failure(413, 'TOO_LARGE', 'That picture is too large.');
  const found = size(b);
  if (!found || !found.w || !found.h || found.w > SIDE || found.h > SIDE)
    throw new Failure(400, 'INVALID_INPUT', 'That is not a picture that can be used here.');
  return found.type;
}
