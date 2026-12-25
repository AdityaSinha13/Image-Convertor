const SIDE = 256;
const MOST = 100 * 1024;

/** Cuts the middle square out of a photo and makes it small. This happens here, so the photo itself is never sent. */
export async function makeAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That picture could not be opened. Use a JPG, PNG or WebP.');
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  bitmap.close();
  const save = (type: string, quality?: number) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, quality));
  // A browser that cannot write WebP answers with a PNG, which may be too large
  for (const [type, quality] of [
    ['image/webp', 0.88],
    ['image/jpeg', 0.86],
    ['image/jpeg', 0.6],
  ] as const) {
    const blob = await save(type, quality);
    if (blob && blob.type === type && blob.size <= MOST) return blob;
  }
  throw new Error('That picture could not be made small enough.');
}
