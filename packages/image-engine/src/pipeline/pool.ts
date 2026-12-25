import { config, LIMITS, machine } from '../core/config';
import { Known, Stopped } from '../core/errors';
import type {
  CodecArgs,
  CodecName,
  CodecOp,
  CodecResult,
  ImageJob,
  ImageJobs,
  Reply,
  Request,
} from '../workers/protocol';
import type { Task } from './scheduler';

/* Each address has to be written out in full, because the build looks for exactly this shape to bundle a worker. */
const START = {
  image: () => new Worker(new URL('../workers/image.worker.ts', import.meta.url), { type: 'module', name: 'pv-image' }),
  avif: () => new Worker(new URL('../workers/avif.worker.ts', import.meta.url), { type: 'module', name: 'pv-avif' }),
  webp: () => new Worker(new URL('../workers/webp.worker.ts', import.meta.url), { type: 'module', name: 'pv-webp' }),
  png: () => new Worker(new URL('../workers/png.worker.ts', import.meta.url), { type: 'module', name: 'pv-png' }),
  gif: () => new Worker(new URL('../workers/gif.worker.ts', import.meta.url), { type: 'module', name: 'pv-gif' }),
  tiff: () => new Worker(new URL('../workers/tiff.worker.ts', import.meta.url), { type: 'module', name: 'pv-tiff' }),
};

interface Call {
  ok(value: unknown): void;
  no(error: Error): void;
  tick?(part: number): void;
}

interface RunOptions {
  move?: Transferable[];
  tick?(part: number): void;
  task?: Task;
}

/** One worker and the requests it has not answered yet. */
class Line {
  readonly calls = new Map<number, Call>();
  key = '';
  answered = 0;
  private count = 0;
  private readonly worker: Worker;

  constructor(name: keyof typeof START, onBroken: (line: Line) => void) {
    this.worker = START[name]();
    this.worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      const call = this.calls.get(data.id);
      if (!call) return;
      if ('p' in data) return call.tick?.(data.p);
      this.calls.delete(data.id);
      this.answered++;
      if ('error' in data) call.no(data.known ? new Known(data.error) : new Error(data.error));
      else call.ok(data.r);
    };
    const broken = () => onBroken(this);
    this.worker.onerror = (e) => {
      e.preventDefault();
      broken();
    };
    this.worker.onmessageerror = broken;
  }

  send(job: string, args: unknown, options: RunOptions = {}): Promise<unknown> {
    return new Promise((ok, no) => {
      const id = ++this.count;
      this.calls.set(id, { ok, no, tick: options.tick });
      this.worker.postMessage({ id, job, args } satisfies Request, options.move ?? []);
    });
  }

  end(error: Error): void {
    this.worker.terminate();
    this.calls.forEach((c) => c.no(error));
    this.calls.clear();
  }
}

const quietest = (lines: Line[]): Line => lines.reduce((a, b) => (b.calls.size < a.calls.size ? b : a));

/** Workers that open, edit and save pictures. */
class ImagePool {
  private lines: Line[] = [];
  private broken = false;
  private idle: ReturnType<typeof setTimeout> | undefined;

  get usable(): boolean {
    return (
      !this.broken &&
      config.workers &&
      typeof OffscreenCanvas !== 'undefined' &&
      !!OffscreenCanvas.prototype.convertToBlob &&
      typeof createImageBitmap === 'function'
    );
  }

  get size(): number {
    return this.lines.length;
  }

  private spawn(): Line {
    const line = new Line('image', (l) => {
      // A worker that never answered means this browser cannot start them at all
      if (!l.answered) this.broken = true;
      this.end(l, new Error('worker stopped'));
    });
    this.lines.push(line);
    line.send('setup', { gpu: config.gpu, pixels: LIMITS.pixels }).catch(() => {});
    return line;
  }

  private end(line: Line, error: Error = new Stopped()): void {
    this.lines = this.lines.filter((l) => l !== line);
    line.end(error);
  }

  /** Prefers the worker that still has this picture open, then an idle one. */
  run<J extends ImageJob>(
    job: J,
    args: ImageJobs[J]['args'],
    options: RunOptions = {},
  ): Promise<ImageJobs[J]['result']> {
    const key = 'key' in args ? args.key : '';
    const free = (l: Line) => !l.calls.size;
    const line =
      this.lines.find((l) => key && l.key === key && free(l)) ??
      this.lines.find(free) ??
      (this.lines.length < machine.lanes() ? this.spawn() : quietest(this.lines));
    if (key) line.key = key;
    if (options.task) options.task.stop = () => this.end(line);
    clearTimeout(this.idle);
    const p = line.send(job, args, options);
    const rest = () => {
      clearTimeout(this.idle);
      this.idle = setTimeout(() => this.trim(), 45000);
    };
    p.then(rest, rest);
    return p as Promise<ImageJobs[J]['result']>;
  }

  /** Closes the workers that have nothing to do. */
  trim(): void {
    for (const l of [...this.lines]) if (!l.calls.size) this.end(l);
  }

  /** Closes all of them, so that new settings apply. Anything running is stopped. */
  reset(): void {
    for (const l of [...this.lines]) this.end(l);
  }
}

export const imagePool = new ImagePool();

/** Workers for the formats a browser cannot read or write. Each kind starts only when it is needed. */
const MOST: Record<CodecName, number> = { avif: 8, webp: 4, png: 4, gif: 2, tiff: 2 };
const codecs = new Map<CodecName, { line: Line; idle?: ReturnType<typeof setTimeout> }[]>();

export function codec<N extends CodecName, O extends CodecOp<N>>(
  name: N,
  op: O,
  args: CodecArgs<N, O>,
  task?: Task,
): Promise<CodecResult<N, O>> {
  const all = codecs.get(name) ?? [];
  codecs.set(name, all);
  type Entry = (typeof all)[number];
  const drop = (entry: Entry, error: Error = new Stopped()) => {
    clearTimeout(entry.idle);
    const i = all.indexOf(entry);
    if (i >= 0) all.splice(i, 1);
    entry.line.end(error);
  };
  let entry = all.find((e) => !e.line.calls.size);
  if (!entry && all.length < Math.min(MOST[name], machine.lanes())) {
    const made: Entry = { line: new Line(name, () => drop(made, new Error('worker stopped'))) };
    all.push((entry = made));
  }
  entry ??= all.reduce((a, b) => (b.line.calls.size < a.line.calls.size ? b : a));
  const used = entry;
  clearTimeout(used.idle);
  if (task) task.stop = () => drop(used);
  const p = used.line.send(op, args, { move: [(args as { buf: ArrayBuffer }).buf] });
  const rest = () => {
    clearTimeout(used.idle);
    used.idle = setTimeout(() => {
      if (!used.line.calls.size) drop(used);
    }, 30000);
  };
  p.then(rest, rest);
  return p as Promise<CodecResult<N, O>>;
}
