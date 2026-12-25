import { Known } from './errors';

const TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  let n = i;
  for (let k = 8; k--;) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});

export async function crc32(blob: Blob, tick?: (bytes: number) => void): Promise<number> {
  let c = ~0;
  for (let p = 0; p < blob.size; p += 4194304) {
    const b = new Uint8Array(await blob.slice(p, p + 4194304).arrayBuffer());
    for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
    tick?.(b.length);
  }
  return ~c >>> 0;
}

export interface NamedBlob {
  name: string;
  blob: Blob;
}

/** Images are already compressed, so they are stored as they are and never all copied into memory. */
export async function zip(list: NamedBlob[], progress?: (part: number) => void): Promise<Blob> {
  const total = list.reduce((a, f) => a + f.blob.size, 0);
  if (total > 4e9 || list.length > 65000)
    throw new Known('That is too much for one ZIP. Remove some images, or save them in smaller groups.');
  const parts: BlobPart[] = [];
  const end: BlobPart[] = [];
  const enc = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  // The signatures hold bytes under 128 only, so text and bytes are the same thing
  const sign = (s: string) => enc.encode(s);
  let at = 0;
  let read = 0;
  for (const { name, blob } of list) {
    const crc = await crc32(blob, (n) => {
      read += n;
      progress?.(read / total);
    });
    const nm = enc.encode(name);
    const d = new DataView(new ArrayBuffer(26));
    for (const [o, v] of [
      [0, 20],
      [2, 0x800],
      [6, time],
      [8, date],
      [22, nm.length],
    ])
      d.setUint16(o, v, true);
    for (const [o, v] of [
      [10, crc],
      [14, blob.size],
      [18, blob.size],
    ])
      d.setUint32(o, v, true);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, at, true);
    parts.push(sign('PK\x03\x04'), d.buffer, nm, blob);
    end.push(sign('PK\x01\x02'), new Uint8Array([20, 0]), d.buffer, tail.buffer, nm);
    at += 30 + nm.length + blob.size;
  }
  const dir = new Blob(end);
  const e = new DataView(new ArrayBuffer(18));
  e.setUint16(4, list.length, true);
  e.setUint16(6, list.length, true);
  e.setUint32(8, dir.size, true);
  e.setUint32(12, at, true);
  return new Blob([...parts, dir, sign('PK\x05\x06'), e.buffer], { type: 'application/zip' });
}
