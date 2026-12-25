/* One queue for every heavy job. It decides what runs next, how much runs at once, and records what happened. */
import { machine } from '../core/config';
import { explain, Known, messageOf, Stopped } from '../core/errors';
import { clamp, Emitter, newId } from '../core/util';

export type TaskStatus = 'queued' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface TaskSpec<T> {
  type: string;
  label: string;
  /** Tasks in a group can be paused or cancelled together. */
  group: string;
  /** Rough memory use in bytes at its peak. */
  cost?: number;
  priority?: number;
  /** 'image' tasks share the workers. Tasks in any other lane run one at a time. */
  lane?: string;
  run(task: Task<T>): Promise<T>;
}

export class Task<T = unknown> {
  readonly id = newId();
  readonly type: string;
  readonly label: string;
  readonly group: string;
  readonly lane: string;
  readonly done: Promise<T>;
  readonly addedAt = Date.now();
  cost: number;
  priority: number;
  seq = 0;
  status: TaskStatus = 'queued';
  progress = 0;
  tries = 0;
  ms = 0;
  error: string | null = null;
  /** Set by whatever is doing the work, so that cancelling can end it at once. */
  stop?: () => void;
  startedAt = 0;
  ok!: (value: T) => void;
  no!: (error: unknown) => void;

  constructor(
    readonly spec: TaskSpec<T>,
    private readonly changed: (task: Task<T>) => void,
  ) {
    this.type = spec.type;
    this.label = spec.label;
    this.group = spec.group;
    this.lane = spec.lane ?? 'image';
    this.cost = spec.cost ?? 0;
    this.priority = spec.priority ?? 0;
    this.done = new Promise<T>((ok, no) => {
      this.ok = ok;
      this.no = no;
    });
    this.done.catch(() => {});
  }

  tick(part: number): void {
    this.progress = clamp(part, 0, 1);
    this.changed(this);
  }
}

interface SchedulerEvents {
  task: Task | undefined;
  /** Memory ran out, so less will run at once from now on. */
  tightened: number;
}

const OUT_OF_ROOM = /memory|allocation|worker stopped/i;

export class Scheduler extends Emitter<SchedulerEvents> {
  private queue: Task[] = [];
  private running = new Set<Task>();
  private held = new Set<string>();
  private seq = 0;
  readonly totals = { completed: 0, failed: 0, cancelled: 0 };

  add<T>(spec: TaskSpec<T>): Task<T> {
    const t = new Task<T>(spec, (task) => this.emit('task', task as Task));
    t.seq = ++this.seq;
    this.queue.push(t as Task);
    this.emit('task', t as Task);
    this.pump();
    return t;
  }

  get counts() {
    return { running: this.running.size, waiting: this.queue.length };
  }

  private room(t: Task): boolean {
    const lane = [...this.running].filter((r) => r.lane === t.lane);
    if (t.lane !== 'image') return lane.length < 1;
    if (lane.length >= machine.lanes()) return false;
    const used = [...this.running].reduce((sum, r) => sum + r.cost, 0);
    return !this.running.size || used + t.cost <= machine.budget();
  }

  private pump(): void {
    for (;;) {
      const ready = this.queue.filter((t) => !this.held.has(t.group));
      if (!ready.length) return;
      let best = ready[0];
      for (const t of ready)
        if (t.priority > best.priority || (t.priority === best.priority && t.seq < best.seq)) best = t;
      const next = this.room(best) ? best : ready.find((x) => x.lane !== best.lane && this.room(x));
      if (!next) return;
      this.queue.splice(this.queue.indexOf(next), 1);
      void this.start(next);
    }
  }

  private async start(t: Task): Promise<void> {
    t.status = 'running';
    t.startedAt = performance.now();
    t.tries++;
    t.progress = 0;
    this.running.add(t);
    this.emit('task', t);
    let out: unknown;
    let failed: { error: unknown } | null = null;
    try {
      out = await t.spec.run(t);
    } catch (error) {
      failed = { error };
    }
    // Cancelling has already closed the task. The status can change while the work above is awaited.
    if ((t.status as TaskStatus) === 'cancelled') return this.pump();
    this.running.delete(t);
    if (!failed) {
      t.ms = performance.now() - t.startedAt;
      return this.close(t, 'completed', undefined, out);
    }
    const { error } = failed;
    // A worker that ran out of memory gets one quiet retry with less running beside it
    if (t.tries < 2 && OUT_OF_ROOM.test(messageOf(error)) && !(error instanceof Known)) {
      machine.tighten();
      this.emit('tightened', machine.squeeze);
      t.status = 'queued';
      this.queue.unshift(t);
      this.emit('task', t);
      return this.pump();
    }
    this.close(t, error instanceof Stopped ? 'cancelled' : 'failed', error);
  }

  private close(t: Task, status: 'completed' | 'failed' | 'cancelled', error?: unknown, out?: unknown): void {
    t.status = status;
    this.totals[status]++;
    if (status === 'completed') t.progress = 1;
    else t.error = explain(error);
    this.emit('task', t);
    if (status === 'completed') t.ok(out);
    else t.no(error ?? new Stopped());
    this.pump();
  }

  cancel(t: Task): void {
    const i = this.queue.indexOf(t);
    if (i >= 0) this.queue.splice(i, 1);
    else if (!this.running.has(t)) return;
    t.status = 'cancelled';
    t.stop?.();
    this.running.delete(t);
    this.close(t, 'cancelled', new Stopped());
  }

  cancelGroup(group: string): void {
    this.held.delete(group);
    // Waiting tasks go first, so that stopping a running one does not start the next
    for (const t of [...this.queue, ...this.running].filter((x) => x.group === group)) this.cancel(t);
  }

  /** Work that has started carries on. Nothing new in the group starts until it is resumed. */
  pause(group: string): void {
    this.held.add(group);
    for (const t of this.queue) if (t.group === group) t.status = 'paused';
    this.emit('task', undefined);
  }

  resume(group: string): void {
    this.held.delete(group);
    for (const t of this.queue) if (t.group === group) t.status = 'queued';
    this.emit('task', undefined);
    this.pump();
  }

  /** Moves a waiting task ahead of the others. */
  first(t: Task): void {
    t.priority = Math.max(0, ...this.queue.map((x) => x.priority)) + 1;
    this.emit('task', t);
    this.pump();
  }
}

export const scheduler = new Scheduler();
