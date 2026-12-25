/* Opens a file, applies the edits, resizes and saves, all away from the page. */
import { frameCount } from '../codecs/sniff';
import { LIMITS } from '../core/config';
import { FORMATS } from '../core/formats';
import { clamp } from '../core/util';
import { adjustPixels, NO_ADJUST } from '../pixels/adjust';
import { encodeBmp } from '../pixels/bmp';
import { canvas, free, hasAlpha, rgbaOf, type Drawable, type Pic } from '../pixels/canvas';
import { adjustmentsOf, frame, renderEdits, type Edits } from '../pixels/edits';
import { gpuAdjust } from '../pixels/gpu';
import { lookAt } from '../pixels/look';
import { resized, scaleTo } from '../pixels/resize';
import type { FitNote, ImageJobs, Made, OutputOptions, RawPixels } from './protocol';
import { serve, type Answer } from './serve';

type OffPic = Pic & OffscreenCanvas;
type Report = (part: number) => void;

/* The last picture stays open for a moment, so a change of settings does not decode it again */
let held: { key: string; bmp: ImageBitmap } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function drop(): void {
  held?.bmp.close();
  held = null;
}

async function open(key: string, blob: Blob): Promise<ImageBitmap> {
  if (held && key && held.key === key) return held.bmp;
  drop();
  const bmp = await createImageBitmap(blob);
  if (bmp.width > LIMITS.side || bmp.height > LIMITS.side || bmp.width * bmp.height > LIMITS.pixels) {
    bmp.close();
    throw new Error('TOOBIG');
  }
  held = { key, bmp };
  return bmp;
}

/** Fills see-through areas in place, so a large picture is not copied once more. */
function flatten(c: Pic, o: OutputOptions): void {
  if (FORMATS[o.format].alpha && !o.bg) return;
  c.x.globalCompositeOperation = 'destination-over';
  c.x.fillStyle = o.bg || '#ffffff';
  c.x.fillRect(0, 0, c.width, c.height);
  c.x.globalCompositeOperation = 'source-over';
}

async function render(b: ImageBitmap, e: Edits, overlay: ImageBitmap | null): Promise<Pic> {
  const a = adjustmentsOf(e);
  if (!(await gpuAdjust.wanted(a, b.width * b.height))) return renderEdits(b, e, { overlay });
  const plain: Edits = { ...e, adj: { ...NO_ADJUST }, filter: 'none', radius: 0, border: 0, shadow: 0, bg: '' };
  const c = renderEdits(b, plain, { overlay: null });
  try {
    await gpuAdjust.run(c, a);
  } catch {
    adjustPixels(c, a);
  }
  if (overlay) c.x.drawImage(overlay, 0, 0);
  return frame(c, e);
}

async function write(c: OffPic, o: OutputOptions, quality: number): Promise<Blob> {
  const type = FORMATS[o.format].mime;
  const q = o.format === 'png' ? undefined : o.format === 'webp' ? Math.min(0.99, quality / 100) : quality / 100;
  const b = await c.convertToBlob({ type, quality: q });
  if (b.type !== type) throw new Error('NOENCODER');
  return b;
}

/**
 * Finds the highest quality that fits. Sizes grow smoothly with quality, so each try aims between the nearest
 * known points instead of the middle. A try that gains little is followed by a plain halving, so it never needs
 * more than a few extra.
 */
async function searchQuality(
  c: OffPic,
  o: OutputOptions,
  start: Blob,
  startQuality: number,
  max: number,
  report: Report,
) {
  const target = Math.log(max);
  let lo = 10;
  let hi = startQuality - 1;
  let smallest = start;
  let best: { blob: Blob; q: number } | null = null;
  let below: [number, number] | null = null;
  let above: [number, number] = [startQuality, Math.log(start.size)];
  let halve = false;
  for (let i = 0; i < 9 && lo <= hi; i++) {
    const span = hi - lo;
    let m: number;
    if (halve) m = (lo + hi) >> 1;
    else if (below) m = Math.floor(below[0] + ((target - below[1]) * (above[0] - below[0])) / (above[1] - below[1]));
    else m = Math.round(above[0] * Math.exp((target - above[1]) * 0.75));
    m = clamp(m, lo, hi);
    const n = await write(c, o, m);
    report(0.8 + 0.02 * i);
    if (n.size <= max) {
      best = { blob: n, q: m };
      below = [m, Math.log(n.size)];
      lo = m + 1;
      if (n.size > max * 0.985) break;
    } else {
      above = [m, Math.log(n.size)];
      hi = m - 1;
      if (n.size < smallest.size) smallest = n;
    }
    halve = hi - lo > span / 2;
  }
  return { best, smallest };
}

async function finish(source: Drawable, o: OutputOptions, report: Report, pixels: boolean): Promise<Answer> {
  let c: OffPic;
  if ('x' in source) c = source as OffPic;
  else {
    c = canvas(source.width, source.height, pixels) as OffPic;
    c.x.drawImage(source, 0, 0);
    if (held?.bmp !== source) free(source);
  }
  flatten(c, o);

  if (pixels) {
    const buf = rgbaOf(c);
    const raw: RawPixels = { buf, w: c.width, h: c.height, q: o.quality };
    free(c);
    if (o.format === 'bmp') {
      const blob = new Blob([encodeBmp(buf, raw.w, raw.h)], { type: FORMATS.bmp.mime });
      return { r: { blob, w: raw.w, h: raw.h, q: o.quality, note: '' } satisfies Made };
    }
    if (o.format === 'tiff' || o.format === 'gif') raw.alpha = hasAlpha(buf);
    return { r: raw, move: [buf] };
  }

  let q = o.quality;
  let note: FitNote = '';
  let out = await write(c, o, q);
  report(0.8);
  const max = o.maxKB * 1024 || Infinity;
  for (let round = 0; out.size > max && round < 6; round++) {
    if (o.format !== 'png') {
      const { best, smallest } = await searchQuality(c, o, out, q, max, report);
      out = smallest;
      if (best) {
        out = best.blob;
        q = best.q;
        note = 'QUALITY';
        break;
      }
    }
    if (!o.shrink || Math.max(c.width, c.height) < 64) break;
    const k = clamp(Math.sqrt(max / out.size) * 0.97, 0.3, 0.9);
    const n = scaleTo(c, c.width * k, c.height * k) as OffPic;
    free(c);
    c = n;
    out = await write(c, o, q);
    note = 'SMALLER';
  }
  const made: Made = { blob: out, w: c.width, h: c.height, q, note };
  free(c);
  return { r: made };
}

type Args<K extends keyof ImageJobs> = ImageJobs[K]['args'];

serve(
  {
    setup({ gpu, pixels }: Args<'setup'>) {
      gpuAdjust.mode = gpu;
      LIMITS.pixels = pixels;
      return { r: true };
    },
    async look({ key, blob, kind }: Args<'look'>) {
      const frames = await frameCount(blob, kind);
      const b = await open(key, blob);
      const { thumb, look } = lookAt(b, kind, false);
      const picture = await (thumb as OffPic).convertToBlob({
        type: look.alpha ? 'image/png' : 'image/jpeg',
        quality: 0.82,
      });
      free(thumb);
      return { r: { ...look, w: b.width, h: b.height, frames, thumb: picture } satisfies ImageJobs['look']['result'] };
    },
    async make({ key, blob, edits, o, overlay, pixels }: Args<'make'>, report: Report) {
      const b = await open(key, blob);
      const src: Drawable = edits ? await render(b, edits, overlay ?? null) : b;
      overlay?.close();
      report(0.35);
      const c = resized(src, o);
      if (src !== b && c !== src) free(src);
      return finish(c, o, report, pixels);
    },
    save: ({ bmp, o, pixels }: Args<'save'>, report: Report) => finish(bmp, o, report, pixels),
    speed: async () => ({ r: await gpuAdjust.measure() }),
    drop() {
      drop();
      return { r: true };
    },
  },
  {
    before: () => clearTimeout(timer),
    after: () => {
      timer = setTimeout(drop, held && held.bmp.width * held.bmp.height > 2e7 ? 4000 : 15000);
    },
    failed: drop,
  },
);
