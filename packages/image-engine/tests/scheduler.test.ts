import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config, machine } from '../src/core/config';
import { Known, Stopped } from '../src/core/errors';
import { Scheduler, type Task } from '../src/pipeline/scheduler';
import { results } from '../src/pipeline/results';

const tick = () => new Promise((ok) => setTimeout(ok, 0));

/** A job that ends when the test says so. */
function job() {
  let finish!: (v: string) => void;
  let fail!: (e: unknown) => void;
  const p = new Promise<string>((ok, no) => {
    finish = ok;
    fail = no;
  });
  return { run: () => p, finish, fail };
}

describe('Scheduler', () => {
  let s: Scheduler;
  const add = (o: {
    run(t: Task<string>): Promise<string>;
    group?: string;
    priority?: number;
    cost?: number;
    lane?: string;
  }) => s.add<string>({ type: 'test', label: '', group: 'g', ...o });

  beforeEach(() => {
    s = new Scheduler();
    config.lanes = 2;
    machine.squeeze = 1;
  });
  afterEach(() => {
    config.lanes = 'auto';
    machine.squeeze = 1;
  });

  it('runs only as many at once as it is allowed to', async () => {
    const jobs = [job(), job(), job()];
    const tasks = jobs.map(add);
    expect(tasks.map((t) => t.status)).toEqual(['running', 'running', 'queued']);
    jobs[0].finish('a');
    expect(await tasks[0].done).toBe('a');
    expect(tasks[2].status).toBe('running');
  });
  it('lets one large job run alone, and holds the next', () => {
    const [a, b] = [job(), job()].map((j) => add({ ...j, cost: 1e12 }));
    expect([a.status, b.status]).toEqual(['running', 'queued']);
  });
  it('does the most important first', async () => {
    const order: string[] = [];
    config.lanes = 1;
    const gate = job();
    add(gate);
    const note = (name: string) => () => {
      order.push(name);
      return Promise.resolve(name);
    };
    add({ run: note('first in') });
    add({ run: note('important'), priority: 5 });
    const last = add({ run: note('moved up') });
    s.first(last as Task);
    gate.finish('');
    await tick();
    expect(order).toEqual(['moved up', 'important', 'first in']);
  });
  it('pauses one group and leaves the others alone', async () => {
    config.lanes = 1;
    const gate = job();
    add({ ...gate, group: 'other' });
    const held = add({ run: () => Promise.resolve('held'), group: 'g' });
    s.pause('g');
    gate.finish('');
    await tick();
    expect(held.status).toBe('paused');
    s.resume('g');
    expect(await held.done).toBe('held');
  });
  it('stops running work when it is cancelled, and starts the next', async () => {
    config.lanes = 1;
    let stopped = false;
    const a = add({ run: job().run });
    a.stop = () => {
      stopped = true;
    };
    const b = add({ run: () => Promise.resolve('b') });
    s.cancel(a as Task);
    await expect(a.done).rejects.toBeInstanceOf(Stopped);
    expect(stopped).toBe(true);
    expect(await b.done).toBe('b');
  });
  it('cancels a whole group without starting any of it', async () => {
    config.lanes = 1;
    let started = 0;
    const run = () => {
      started++;
      return job().run();
    };
    const tasks = [1, 2, 3].map(() => add({ run }));
    s.cancelGroup('g');
    expect((await Promise.allSettled(tasks.map((t) => t.done))).every((r) => r.status === 'rejected')).toBe(true);
    expect(started).toBe(1);
    expect(s.counts).toEqual({ running: 0, waiting: 0 });
  });
  it('tries once more after running out of memory, with less at once', async () => {
    let tries = 0;
    const t = add({ run: () => (++tries === 1 ? Promise.reject(new Error('worker stopped')) : Promise.resolve('ok')) });
    expect(await t.done).toBe('ok');
    expect(machine.squeeze).toBe(0.5);
  });
  it('does not repeat a failure that would only happen again', async () => {
    let tries = 0;
    const t = add({ run: () => (tries++, Promise.reject(new Known('Damaged.'))) });
    await expect(t.done).rejects.toThrow('Damaged.');
    expect([tries, t.status, t.error]).toEqual([1, 'failed', 'Damaged.']);
  });
});

describe('Results', () => {
  const it1 = { id: 'a', rev: 0 };
  const out = (n: number) => ({ blob: new Blob(['x'.repeat(n)]), w: 1, h: 1, note: '' });
  beforeEach(() => results.clear());

  it('returns a finished file for the same picture and options only', () => {
    results.put(it1, { q: 80 }, out(5));
    expect(results.get(it1, { q: 80 })?.blob.size).toBe(5);
    expect(results.get(it1, { q: 81 })).toBeUndefined();
    expect(results.get({ id: 'a', rev: 1 }, { q: 80 })).toBeUndefined();
  });
  it('counts its size correctly when an entry is replaced or forgotten', () => {
    results.put(it1, {}, out(5));
    results.put(it1, {}, out(9));
    expect(results.stats).toEqual({ files: 1, bytes: 9 });
    results.forget(['a']);
    expect(results.stats).toEqual({ files: 0, bytes: 0 });
  });
});
