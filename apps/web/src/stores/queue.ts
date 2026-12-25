/* A list of images and one set of options. The Converter uses it now. The Compressor and Resizer will share it. */
import {
  explain,
  FORMAT_OF,
  FORMATS,
  machine,
  newId,
  processImage,
  scheduler as sharedScheduler,
  Stopped,
  type Format,
  type Output,
  type ProcessOptions,
  type Scheduler,
  type Task,
} from '@pixelvolt/image-engine';
import { useCallback, useSyncExternalStore } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { saveFiles } from '@/lib/save';
import { cleanName, many, short, uniqueNames } from '@/lib/text';
import { getItem, itemName, useLibrary, whenRead, type ImageItem } from './library';
import { notify, say } from './notes';
import { useSettings, type Preset } from './settings';

export type JobState = 'idle' | 'wait' | 'work' | 'done' | 'bad' | 'stopped';

export interface Job {
  id: string;
  imageId: string;
  state: JobState;
  /** A name typed by the person. Empty follows the naming pattern. */
  name: string;
  err: string;
  /** The options and edits the result was made with. */
  sign: string;
  out: Output | null;
  /** It was waiting when the app last closed. */
  cut: boolean;
}

export interface QueueOptions extends Omit<ProcessOptions, 'format'> {
  /** 'same' follows each original. */
  format: Format | 'same';
  /** Fill clear areas even in formats that could keep them. */
  fill: boolean;
  naming: string;
  /** The preset these options came from, until one of them changes. */
  preset: string;
}

export interface QueueState {
  jobs: Record<string, Job>;
  order: string[];
  phase: 'idle' | 'run' | 'paused';
  options: QueueOptions;
  /** How long the last run took, pauses not counted. */
  took: number;
  /** Images finished in this run, failures included. */
  finished: number;
}

export interface QueueWords {
  do: string;
  doing: string;
  done: string;
  /** Start of the ZIP file's name. */
  zip: string;
  /** Task type for the scheduler. */
  type: string;
}

const active = (j: Job): boolean => j.state === 'wait' || j.state === 'work';

export function baseOptions(): QueueOptions {
  const s = useSettings.getState();
  return {
    format: s.format,
    quality: s.quality,
    bg: s.bg,
    fill: false,
    mode: 'none',
    w: 0,
    h: 0,
    pct: 50,
    fit: 'inside',
    enlarge: false,
    maxKB: 0,
    shrink: true,
    dpi: 0,
    naming: s.naming,
    preset: '',
  };
}

export const presetOptions = (p: Preset): Partial<QueueOptions> => ({
  format: p.format,
  quality: p.quality,
  bg: p.bg || useSettings.getState().bg,
  fill: !!p.bg,
  mode: p.mode,
  w: p.w,
  h: p.h,
  fit: p.fit,
  enlarge: p.enlarge,
  maxKB: p.maxKB,
  shrink: true,
  preset: p.id,
});

/** The options with every default worked out for one image. */
export function optionsFor(
  it: Pick<ImageItem, 'kind' | 'alpha'>,
  options: QueueOptions,
  extra: Partial<ProcessOptions> = {},
): ProcessOptions {
  const { naming: _naming, preset: _preset, fill, format: wanted, ...rest } = options;
  const format = wanted === 'same' ? (FORMAT_OF[it.kind] ?? (it.kind === 'HEIC' && !it.alpha ? 'jpg' : 'png')) : wanted;
  return { ...rest, format, bg: FORMATS[format].alpha && !fill ? '' : rest.bg, ...extra };
}

export class ImageQueue {
  readonly store: StoreApi<QueueState>;
  private tasks = new Map<string, Task<Output>>();
  /** Goes up whenever a run starts or is cancelled, so late results from an old run are ignored. */
  private run = 0;
  private startedAt = 0;
  private pausedAt = 0;
  private idleMs = 0;

  constructor(
    readonly key: string,
    readonly words: QueueWords,
    options: QueueOptions,
    private readonly extra: Partial<ProcessOptions> = {},
    private readonly make: typeof processImage = processImage,
    private readonly scheduler: Scheduler = sharedScheduler,
  ) {
    this.store = createStore<QueueState>(() => ({ jobs: {}, order: [], phase: 'idle', options, took: 0, finished: 0 }));
  }

  get state(): QueueState {
    return this.store.getState();
  }
  list(s = this.state): Job[] {
    return s.order.map((id) => s.jobs[id]);
  }
  has(imageId: string, s = this.state): boolean {
    return s.order.some((id) => s.jobs[id].imageId === imageId);
  }

  private patch(ids: string[], changes: Partial<Job>): void {
    this.store.setState((s) => {
      const jobs = { ...s.jobs };
      for (const id of ids) if (jobs[id]) jobs[id] = { ...jobs[id], ...changes };
      return { jobs };
    });
  }

  setOptions(changes: Partial<QueueOptions>): void {
    this.store.setState((s) => ({ options: { ...s.options, preset: '', ...changes } }));
  }

  add(imageIds: string[]): void {
    const fresh: Job[] = imageIds
      .filter((id) => !this.has(id))
      .map((imageId) => ({ id: newId(), imageId, state: 'idle', name: '', err: '', sign: '', out: null, cut: false }));
    this.insert(fresh);
  }

  insert(list: Job[]): void {
    if (!list.length) return;
    this.store.setState((s) => ({
      jobs: { ...s.jobs, ...Object.fromEntries(list.map((j) => [j.id, j])) },
      order: [...s.order, ...list.map((j) => j.id)],
    }));
  }

  /** Changes when a finished file would come out differently. */
  sign(it: Pick<ImageItem, 'kind' | 'alpha' | 'rev'>, options = this.state.options): string {
    // Long lists ask this often, and most images in them share the answer
    let known = this.signs.get(options);
    if (!known) this.signs.set(options, (known = new Map()));
    const key = it.kind + it.alpha;
    let sign = known.get(key);
    if (!sign) known.set(key, (sign = JSON.stringify(optionsFor(it, options, this.extra))));
    return sign + it.rev;
  }
  private signs = new WeakMap<QueueOptions, Map<string, string>>();
  isStale(j: Job, it: ImageItem | undefined, options = this.state.options): boolean {
    return j.state === 'done' && !!it && j.sign !== this.sign(it, options);
  }
  todo(s = this.state): Job[] {
    return this.list(s).filter(
      (j) => j.state === 'idle' || j.state === 'stopped' || this.isStale(j, getItem(j.imageId), s.options),
    );
  }

  /** Every image becomes a task. The scheduler decides how many run together. */
  start(list: Job[] = this.todo()): void {
    if (!list.length) return;
    const ids = list.map((j) => j.id);
    if (this.state.phase === 'idle') {
      this.run++;
      this.startedAt = performance.now();
      this.idleMs = 0;
      this.store.setState({ phase: 'run', finished: 0 });
      say(`${this.words.doing} ${many(list.length, 'image')}`);
    }
    for (const id of ids) this.dropTask(id);
    this.patch(ids, { state: 'wait', out: null, err: '', cut: false });
    for (const id of ids) this.launch(id, this.run);
  }

  private launch(id: string, run: number): void {
    const { imageId } = this.state.jobs[id];
    const it = getItem(imageId);
    const wanted = () => this.run === run && !!this.state.jobs[id] && this.tasks.get(id) === task;
    const task: Task<Output> = this.scheduler.add<Output>({
      type: this.words.type,
      label: it?.file.name ?? '',
      group: this.key,
      cost: it?.w ? machine.cost(it.w, it.h) : 2e7,
      run: async (self) => {
        // The scheduler may start this before add() has returned
        await Promise.resolve();
        if (!wanted()) throw new Stopped();
        this.patch([id], { state: 'work' });
        await whenRead(imageId);
        const now = getItem(imageId);
        if (!now || !wanted()) throw new Stopped();
        if (now.state === 'bad') {
          this.patch([id], { state: 'bad', err: now.err });
          throw new Error(now.err);
        }
        self.cost = machine.cost(now.w, now.h);
        this.patch([id], { sign: this.sign(now) });
        return this.make(now, optionsFor(now, this.state.options, this.extra), wanted, self as Task);
      },
    });
    this.tasks.set(id, task);
    const settle = (changes: Partial<Job>) => {
      if (!wanted()) return;
      this.tasks.delete(id);
      const known = this.state.jobs[id];
      this.patch([id], changes.state === 'bad' && known.state === 'bad' ? { err: known.err } : changes);
      this.store.setState((s) => ({ finished: s.finished + 1 }));
      this.endIfDone();
    };
    task.done.then(
      (out) => settle({ state: 'done', out }),
      (e: unknown) => settle(e instanceof Stopped ? { state: 'stopped' } : { state: 'bad', err: explain(e) }),
    );
  }

  private endIfDone(): void {
    if (this.tasks.size || this.state.phase === 'idle') return;
    if (this.state.phase === 'paused') this.scheduler.resume(this.key);
    const jobs = this.list();
    const done = jobs.filter((j) => j.state === 'done').length;
    const bad = jobs.filter((j) => j.state === 'bad').length;
    this.store.setState({ phase: 'idle', took: performance.now() - this.startedAt - this.idleMs });
    say(`${many(done, 'image')} ready${bad ? `, ${bad} failed` : ''}`);
    if (useSettings.getState().autoSave && done) void this.download();
  }

  private dropTask(id: string): void {
    const t = this.tasks.get(id);
    this.tasks.delete(id);
    if (t) this.scheduler.cancel(t as Task);
  }

  /** Milliseconds left, once enough images are finished to judge it fairly. 0 means it is too early to say. */
  left(): number {
    const { phase, finished } = this.state;
    if (phase !== 'run') return 0;
    const waiting = this.list().filter(active).length;
    const t = performance.now() - this.startedAt - this.idleMs;
    return finished >= Math.max(3, machine.lanes() * 2) && t > 2500 && waiting ? (t / finished) * waiting : 0;
  }

  /** Images in progress finish first. */
  pause(): void {
    if (this.state.phase !== 'run') return;
    this.pausedAt = performance.now();
    this.scheduler.pause(this.key);
    this.store.setState({ phase: 'paused' });
  }
  resume(): void {
    if (this.state.phase !== 'paused') return;
    this.idleMs += performance.now() - this.pausedAt;
    this.store.setState({ phase: 'run' });
    this.scheduler.resume(this.key);
  }
  cancel(): void {
    this.run++;
    this.tasks.clear();
    this.scheduler.cancelGroup(this.key);
    this.patch(
      this.list()
        .filter(active)
        .map((j) => j.id),
      { state: 'stopped' },
    );
    this.store.setState({ phase: 'idle' });
  }

  /** Moves an image to the top and does it next. */
  first(id: string): void {
    const t = this.tasks.get(id);
    if (t) this.scheduler.first(t as Task);
    this.store.setState((s) => ({ order: [id, ...s.order.filter((x) => x !== id)] }));
  }
  rename(id: string, name: string): void {
    this.patch([id], { name: name.trim() ? cleanName(name) : '' });
  }

  private take(gone: Job[]): void {
    const ids = new Set(gone.map((j) => j.id));
    for (const id of ids) this.dropTask(id);
    this.store.setState((s) => {
      const jobs = { ...s.jobs };
      for (const id of ids) delete jobs[id];
      return { jobs, order: s.order.filter((id) => !ids.has(id)) };
    });
    this.endIfDone();
  }

  /** Takes images off this list. They stay in the workspace. */
  remove(list: Job[]): void {
    const before = this.state.order;
    this.take(list);
    const it = list.length === 1 ? getItem(list[0].imageId) : undefined;
    notify(`${it ? short(itemName(it)) : many(list.length, 'image')} taken off this list`, {
      action: { label: 'Undo', run: () => this.putBack(list, before) },
    });
  }
  private putBack(list: Job[], before: string[]): void {
    const back = list
      .filter((j) => getItem(j.imageId) && !this.has(j.imageId))
      .map((j) => (active(j) ? { ...j, state: 'stopped' as const } : j));
    this.insert(back);
    this.store.setState((s) => {
      const place = new Map(before.map((id, i) => [id, i]));
      const old = s.order.filter((id) => place.has(id)).sort((a, b) => place.get(a)! - place.get(b)!);
      return { order: [...old, ...s.order.filter((id) => !place.has(id))] };
    });
  }

  private lost = new Map<string, Job>();
  /** Images that were removed from the workspace leave the list too, and come back if that is undone. */
  forget(imageIds: string[]): void {
    const gone = this.list().filter((j) => imageIds.includes(j.imageId));
    if (!gone.length) return;
    for (const j of gone) this.lost.set(j.imageId, active(j) ? { ...j, state: 'stopped' } : j);
    this.take(gone);
  }
  recall(imageIds: string[]): void {
    const back = imageIds.map((id) => this.lost.get(id)).filter((j): j is Job => !!j);
    for (const id of imageIds) this.lost.delete(id);
    this.insert(back);
  }

  /** Finished file names by job id, without two the same. */
  names(s = this.state, items = useLibrary.getState().items, day = new Date()): Map<string, string> {
    const jobs = this.list(s);
    const pad = String(jobs.length).length;
    const date = [day.getFullYear(), day.getMonth() + 1, day.getDate()]
      .map((n) => String(n).padStart(2, '0'))
      .join('-');
    const wanted = jobs.map((j, i) => {
      const it = items[j.imageId];
      const format = optionsFor(it?.kind ? it : { kind: 'PNG', alpha: false }, s.options).format;
      const size = j.out ?? it;
      // A JPG that was kept as it is also keeps the spelling of its extension
      const ext = j.out?.kept && it?.ext === 'jpeg' ? 'jpeg' : format;
      const parts: Record<string, string | number> = {
        name: it?.name ?? '',
        n: String(i + 1).padStart(pad, '0'),
        w: size?.w || '…',
        h: size?.h || '…',
        format,
        date,
      };
      const base =
        j.name || (s.options.naming || '{name}').replace(/\{(\w+)\}/g, (all, k: string) => String(parts[k] ?? all));
      return { id: j.id, name: `${cleanName(base)}.${ext}` };
    });
    return new Map(uniqueNames(wanted).map((f) => [f.id, f.name]));
  }

  async download(progress?: (part: number) => void): Promise<void> {
    const names = this.names();
    const files = this.list()
      .filter((j) => j.state === 'done' && j.out)
      .map((j) => ({ name: names.get(j.id)!, blob: j.out!.blob }));
    try {
      await saveFiles(files, this.words.zip, progress);
    } catch (e) {
      notify(explain(e), { bad: true });
    }
  }
}

export const useQueue = <T>(queue: ImageQueue, pick: (s: QueueState) => T): T => useStore(queue.store, pick);

/** The whole state, for parts of the screen that look at every image. They redraw less often as the list grows. */
export function useWholeQueue(queue: ImageQueue): QueueState {
  const subscribe = useCallback(
    (redraw: () => void) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let last = 0;
      const stop = queue.store.subscribe((s, before) => {
        const gap = Math.min(700, Math.max(0, s.order.length - 40) * 2.5);
        const wait = last + gap - performance.now();
        // What the person did themselves shows at once
        if (wait <= 0 || s.phase !== before.phase || s.order !== before.order || s.options !== before.options) {
          clearTimeout(timer);
          timer = undefined;
          last = performance.now();
          redraw();
        } else
          timer ??= setTimeout(() => {
            timer = undefined;
            last = performance.now();
            redraw();
          }, wait);
      });
      return () => {
        clearTimeout(timer);
        stop();
      };
    },
    [queue],
  );
  return useSyncExternalStore(subscribe, queue.store.getState);
}
