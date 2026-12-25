/* One image, from first look to finished file. */
import { decodeFile, checkFile, keepOpen, loadSource } from '../codecs/decode';
import { setDpi } from '../codecs/dpi';
import { browser, encode } from '../codecs/encode';
import { framesNote, sniff } from '../codecs/sniff';
import { machine } from '../core/config';
import { Known, messageOf, Stopped, TOO_BIG } from '../core/errors';
import { FAST_KINDS, FORMAT_OF, FORMATS, pngColours, type Format } from '../core/formats';
import type { Inspection, SourceImage } from '../core/source';
import { clamp, fileSize } from '../core/util';
import { canvas, canvasBlob, free } from '../pixels/canvas';
import { drawLettering, pictureSize } from '../pixels/edits';
import { lookAt } from '../pixels/look';
import { keepsSize, planSize, resized, scaleTo } from '../pixels/resize';
import type { FitNote, Made, OutputOptions, RawPixels } from '../workers/protocol';
import { codec, imagePool } from './pool';
import { results, type Output } from './results';
import { scheduler, type Task } from './scheduler';

export interface ProcessOptions extends OutputOptions {
  /** Below quality 100, save a PNG with fewer colours. */
  lossyPng?: boolean;
  /** Save again even when the file is already the right kind and size. */
  recompress?: boolean;
  /** Keep the original when the new file would be larger. */
  keepSmaller?: boolean;
  /** Print resolution for JPG and PNG. 0 leaves it unset. */
  dpi?: number;
}

/** Leaves a mark that tests and the browser's own tools can read, showing which route each image took. */
const route = (name: 'worker' | 'page') => performance.mark(`pixelvolt:${name}`);

/** The page tries again by itself, so the person is not told. A developer should be. */
const fallback = (what: string, e: unknown) =>
  console.warn(`PixelVolt: ${what} on the page instead of in a worker.`, messageOf(e));

scheduler.on('tightened', () => imagePool.trim());

/* ---------- First look ---------- */
export async function inspect(id: string, file: Blob & { name?: string }, task?: Task): Promise<Inspection> {
  const kind = await sniff(file);
  const size = await checkFile(file, kind);
  if (task && size) task.cost = machine.cost(...size) / 3;
  if (imagePool.usable && FAST_KINDS.has(kind))
    try {
      const { frames, ...r } = await imagePool.run('look', { key: `${id}-0`, blob: file, kind }, { task });
      route('worker');
      return { ...r, kind, note: framesNote(kind, frames) };
    } catch (e) {
      if (e instanceof Known || e instanceof Stopped) throw e;
      if (/TOOBIG/.test(messageOf(e))) throw new Known(TOO_BIG);
      // Damaged files end up here too. The page either opens the file or explains what is wrong with it.
    }
  const { pic, note } = await decodeFile(file, kind);
  route('page');
  const { thumb, look } = lookAt(pic, kind, false);
  const blob = await canvasBlob(thumb, look.alpha ? 'image/png' : 'image/jpeg', 0.82);
  free(thumb);
  keepOpen(id, pic, 2);
  return { ...look, kind, w: pic.width, h: pic.height, note, thumb: blob };
}

/* ---------- Making a file ---------- */
export async function processImage(
  it: SourceImage,
  o: ProcessOptions,
  alive: () => boolean = () => true,
  task?: Task,
): Promise<Output> {
  const check = () => {
    if (!alive()) throw new Stopped();
  };
  const label = FORMATS[o.format].label;
  const untouched = !it.edits && FORMAT_OF[it.kind] === o.format;
  const sameSize = keepsSize(planSize(it.w, it.h, o), it.w, it.h);
  const max = o.maxKB * 1024 || Infinity;
  const fits = it.file.size <= max;
  if (untouched && sameSize && fits && !o.recompress && !o.dpi && !(o.bg && it.alpha))
    return { blob: it.file, w: it.w, h: it.h, kept: true, note: `Already ${label}, kept as it is.` };
  check();
  const known = results.get(it, o);
  if (known) return known;

  let r = await inWorker(it, o, check, task);
  check();
  if (r) route('worker');
  else {
    r = await onPage(it, o, check);
    route('page');
  }
  check();

  if (untouched && sameSize && o.keepSmaller && r.blob.size >= it.file.size && fits)
    return {
      blob: it.file,
      w: it.w,
      h: it.h,
      kept: true,
      note: 'The original is already smaller, so it was kept.',
    };
  let note = '';
  if (r.blob.size > max) note = `Could not get under ${fileSize(max)}. This is the smallest version made.`;
  else if (r.note === 'QUALITY') note = `Quality lowered to ${r.q} to fit ${fileSize(max)}.`;
  else if (r.note === 'SMALLER') note = `Made smaller, to ${r.w} × ${r.h}, to fit ${fileSize(max)}.`;
  else if (it.kind !== 'SVG') note = it.note;
  if (it.alpha && !FORMATS[o.format].alpha)
    note = `${note} ${label} has no transparency, so clear areas were filled.`.trim();
  const blob = o.dpi ? await setDpi(r.blob, o.format, o.dpi) : r.blob;
  return results.put(it, o, { blob, w: r.w, h: r.h, q: r.q, note });
}

const NATIVE: ReadonlySet<Format> = new Set<Format>(['png', 'jpg', 'webp']);

const needsCodec = (o: ProcessOptions): boolean =>
  !NATIVE.has(o.format) ||
  (o.format === 'png' && !!o.lossyPng && pngColours(o.quality) > 0) ||
  (o.format === 'webp' && browser.noWebp);

/** Pixels to a finished file, for formats the browser cannot write itself. */
async function writeWith(r: Made | RawPixels, format: Format, task?: Task): Promise<Made> {
  if ('blob' in r) return r;
  const { buf, w, h, q } = r;
  let out: { buf: ArrayBuffer };
  if (format === 'png') out = await codec('png', 'encode', { buf, w, h, colours: pngColours(q) }, task);
  else if (format === 'avif' || format === 'webp') out = await codec(format, 'encode', { buf, w, h, quality: q }, task);
  else out = await codec(format as 'tiff' | 'gif', 'encode', { buf, w, h, alpha: !!r.alpha }, task);
  return { blob: new Blob([out.buf], { type: FORMATS[format].mime }), w, h, q, note: '' };
}

/** The usual route. Returns null when this image has to be made on the page. */
async function inWorker(it: SourceImage, o: ProcessOptions, check: () => void, task?: Task): Promise<Made | null> {
  const pixels = needsCodec(o);
  if (!imagePool.usable || !FAST_KINDS.has(it.kind) || (pixels && o.maxKB)) return null;
  const { format, quality, bg, mode, w, h, pct, fit, enlarge, maxKB, shrink } = o;
  const wanted: OutputOptions = { format, quality, bg, mode, w, h, pct, fit, enlarge, maxKB, shrink };
  let overlay: ImageBitmap | null | undefined;
  if (it.edits && (it.edits.texts.length || it.edits.mark.type !== 'none')) {
    overlay = await letteringOf(it);
    if (!overlay) return null;
  }
  try {
    const r = await imagePool.run(
      'make',
      { key: `${it.id}-0`, blob: it.file, edits: it.edits, o: wanted, overlay, pixels },
      { task, move: overlay ? [overlay] : [], tick: (p) => task?.tick(p * (pixels ? 0.4 : 1)) },
    );
    if (!pixels) return r as Made;
    check();
    return await writeWith(r, format, task);
  } catch (e) {
    const message = messageOf(e);
    if (e instanceof Known || e instanceof Stopped) throw e;
    if (/TOOBIG/.test(message)) throw new Known(TOO_BIG);
    if (/NOENCODER/.test(message)) browser.noWebp = true;
    // The scheduler gives a job that ran out of memory one more try, with less running beside it
    else if (/memory|allocation|worker stopped/i.test(message) && (task?.tries ?? 2) < 2) throw e;
    fallback('an image was made', e);
    return null;
  }
}

/** Text needs the page's fonts, so it is drawn here on a clear sheet and laid on top in the worker. */
async function letteringOf(it: SourceImage): Promise<ImageBitmap | null> {
  const [w, h] = pictureSize(it.w, it.h, it.edits!);
  if (w * h > 4e7) return null;
  const c = canvas(w, h);
  drawLettering(c.x, it.edits!, w, h);
  const b = await createImageBitmap(c);
  free(c);
  return b;
}

/** The same steps on the page. Used for SVG, HEIC and TIFF, and when a browser has no worker canvas. */
async function onPage(it: SourceImage, o: ProcessOptions, check: () => void): Promise<Made> {
  const src = await loadSource(it);
  check();
  let c = resized(src, o);
  let q = o.quality;
  let note: FitNote = '';
  let blob = await encode(c, o.format, q, o);
  check();
  const max = o.maxKB * 1024 || Infinity;
  const tunable = (FORMATS[o.format].lossy && o.format !== 'gif') || (o.format === 'png' && !!o.lossyPng);
  for (let round = 0; blob.size > max && round < 6; round++) {
    if (tunable) {
      let lo = 10;
      let hi = q - 1;
      let best: { blob: Blob; q: number } | null = null;
      for (let i = 0; i < (o.format === 'avif' ? 4 : 6) && lo <= hi; i++) {
        const m = (lo + hi) >> 1;
        const b = await encode(c, o.format, m, o);
        check();
        if (b.size <= max) {
          best = { blob: b, q: m };
          lo = m + 1;
        } else {
          hi = m - 1;
          if (b.size < blob.size) blob = b;
        }
      }
      if (best) {
        ({ blob, q } = best);
        note = 'QUALITY';
        break;
      }
    }
    if (!o.shrink || Math.max(c.width, c.height) < 64) break;
    const k = clamp(Math.sqrt(max / blob.size) * 0.97, 0.3, 0.9);
    const n = scaleTo(c, c.width * k, c.height * k);
    if (c !== src) free(c);
    c = n;
    blob = await encode(c, o.format, q, o);
    check();
    note = 'SMALLER';
  }
  const made: Made = { blob, w: c.width, h: c.height, q, note };
  if (c !== src) free(c);
  return made;
}
