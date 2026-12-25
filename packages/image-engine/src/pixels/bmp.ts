/** A 24-bit BMP. No browser writes these. */
export function encodeBmp(rgba: ArrayBuffer, w: number, h: number): Uint8Array<ArrayBuffer> {
  const s = new Uint8Array(rgba);
  const row = (w * 3 + 3) & ~3;
  const out = new Uint8Array(54 + row * h);
  const v = new DataView(out.buffer);
  out[0] = 66;
  out[1] = 77;
  for (const [at, value] of [
    [2, out.length],
    [10, 54],
    [14, 40],
    [18, w],
    [22, h],
    [34, row * h],
    [38, 11811],
    [42, 11811],
  ])
    v.setUint32(at, value, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  for (let y = 0; y < h; y++)
    for (let x = 0, i = y * w * 4, p = 54 + (h - 1 - y) * row; x < w; x++, i += 4, p += 3) {
      out[p] = s[i + 2];
      out[p + 1] = s[i + 1];
      out[p + 2] = s[i];
    }
  return out;
}
