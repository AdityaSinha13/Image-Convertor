/* Opens any supported file on the page. The workers have a quicker route for the common kinds. */
import { LIMITS } from '../core/config';
import { Known, messageOf, Stopped, TOO_BIG } from '../core/errors';
import type { Kind } from '../core/formats';
import type { SourceImage } from '../core/source';
import { fileSize } from '../core/util';
import { canvas, free, guard, type Pic } from '../pixels/canvas';
import { renderEdits } from '../pixels/edits';
import { codec } from '../pipeline/pool';
import { frameCount, framesNote, headerSize } from './sniff';
import { cleanSvg } from './svg';

const damaged = (kind: Kind) => new Known(`This ${kind} could not be opened. It may be damaged or incomplete.`);

async function viaImage(blob: Blob, w?: number, h?: number): Promise<Pic> {
  const url = URL.createObjectURL(blob);
  const im = new Image();
  try {
    im.src = url;
    await im.decode();
    const c = canvas(w ?? im.naturalWidth, h ?? im.naturalHeight);
    c.x.drawImage(im, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
    im.src = '';
  }
}

/** Applies the direction a camera or scanner recorded (EXIF values 1 to 8). */
function turn(c: Pic, o: number): Pic {
  if (!(o > 1 && o < 9)) return c;
  const { width: w, height: h } = c;
  const r = canvas(o > 4 ? h : w, o > 4 ? w : h);
  const m = [
    [-1, 0, 0, 1, w, 0],
    [-1, 0, 0, -1, w, h],
    [1, 0, 0, -1, 0, h],
    [0, 1, 1, 0, 0, 0],
    [0, 1, -1, 0, h, 0],
    [0, -1, -1, 0, h, w],
    [0, -1, 1, 0, 0, w],
  ][o - 2] as [number, number, number, number, number, number];
  r.x.setTransform(...m);
  r.x.drawImage(c, 0, 0);
  r.x.setTransform(1, 0, 0, 1, 0, 0);
  free(c);
  return r;
}

/** Refuses files that cannot be opened, with the reason, before any work is done on them. */
export async function checkFile(file: Blob, kind: Kind): Promise<[number, number] | null> {
  if (!file.size) throw new Known('This file is empty.');
  if (file.size > LIMITS.file)
    throw new Known(`This file is over ${fileSize(LIMITS.file)}, which is more than the app opens.`);
  if (kind === 'video') throw new Known('This is a video. PixelVolt works with still images.');
  if (kind === 'PDF') throw new Known('This is a PDF, not an image.');
  if (!kind) throw new Known('This is not an image format PixelVolt can read.');
  const size = await headerSize(file, kind);
  if (size) {
    if (!size[0] || !size[1]) throw damaged(kind);
    guard(...size);
  }
  return size;
}

async function decodeTiff(file: Blob): Promise<{ pic: Pic; note: string }> {
  const r = await codec('tiff', 'decode', { buf: await file.arrayBuffer(), pixels: LIMITS.pixels });
  const c = canvas(r.w, r.h);
  c.x.putImageData(new ImageData(new Uint8ClampedArray(r.buf), r.w, r.h), 0, 0);
  return { pic: turn(c, r.orient), note: r.pages > 1 ? `Page 1 only. This TIFF has ${r.pages} pages.` : '' };
}

async function decodeHeic(file: Blob): Promise<Pic> {
  // The build that needs no code written at run time, which the security rules of the finished site forbid
  const { heicTo } = await import('heic-to/csp');
  const b = (await heicTo({ blob: file, type: 'bitmap' })) as ImageBitmap;
  try {
    const c = canvas(b.width, b.height);
    c.x.drawImage(b, 0, 0);
    return c;
  } finally {
    b.close();
  }
}

export async function decodeFile(file: Blob, kind: Kind): Promise<{ pic: Pic; note: string }> {
  await checkFile(file, kind);
  try {
    if (kind === 'SVG') {
      const s = cleanSvg(await file.text());
      const pic = await viaImage(new Blob([s.text], { type: 'image/svg+xml' }), s.w, s.h);
      return { pic, note: s.removed ? 'Scripts or outside links were removed from this SVG.' : '' };
    }
    if (kind === 'TIFF') return await decodeTiff(file);
    const note = framesNote(kind, await frameCount(file, kind));
    try {
      return { pic: await viaImage(file), note };
    } catch (e) {
      if (kind !== 'HEIC' || e instanceof Known) throw e;
    }
    return { pic: await decodeHeic(file), note };
  } catch (e) {
    if (e instanceof Known || e instanceof Stopped) throw e;
    if (/TOOBIG/.test(messageOf(e))) throw new Known(TOO_BIG);
    throw damaged(kind);
  }
}

/* The last few originals stay decoded for a moment, so stepping between tools is quick */
const open = new Map<string, Pic>();
let openTimer: ReturnType<typeof setTimeout> | undefined;

export function keepOpen(id: string, pic: Pic, most = 3): void {
  open.delete(id);
  open.set(id, pic);
  const pixels = () => [...open.values()].reduce((a, c) => a + c.width * c.height, 0);
  while (open.size > 1 && (open.size > most || pixels() > 5e7)) open.delete(open.keys().next().value!);
  clearTimeout(openTimer);
  openTimer = setTimeout(() => open.clear(), 60000);
}

/** The image as the person sees it: the original with any edits applied. Never draw on the result. */
export async function loadSource(it: SourceImage, original = false): Promise<Pic> {
  let c = open.get(it.id);
  if (!c) c = (await decodeFile(it.file, it.kind)).pic;
  keepOpen(it.id, c);
  return it.edits && !original ? renderEdits(c, it.edits) : c;
}
