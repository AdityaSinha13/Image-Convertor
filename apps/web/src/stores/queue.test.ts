import { Known, Scheduler } from '@pixelvolt/image-engine';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { engine, files, resetEngine } from '../../tests/engine';
import { addFiles, getItem, patchItem, removeItems, useLibrary, whenRead } from './library';
import { useNotes } from './notes';
import { baseOptions, ImageQueue, optionsFor, presetOptions, type Job } from './queue';
import { queues } from './queues';
import { PRESETS, useSettings } from './settings';

vi.mock('@pixelvolt/image-engine', async (original) => ({
  ...(await original<typeof import('@pixelvolt/image-engine')>()),
  inspect: (...a: [string, File]) => engine.inspect(...a),
}));

const words = { do: 'Convert', doing: 'Converting', done: 'Converted', zip: 'converted', type: 'conversion' };
const make = () => new ImageQueue('test', words, baseOptions(), {}, engine.processImage as never, new Scheduler());
const idle = (q: ImageQueue) => vi.waitFor(() => expect(q.state.phase).toBe('idle'));
const states = (q: ImageQueue) => q.list().map((j) => j.state);
const undo = async () => {
  // The same action the Undo button in a message runs
  const { toast } = await import('sonner');
  const last = toast.getHistory().at(-1) as unknown as { action: { onClick(): void } };
  last.action.onClick();
};

async function add(q: ImageQueue, ...names: string[]): Promise<string[]> {
  const ids = addFiles(files(...names), true);
  await Promise.all(ids.map(whenRead));
  q.add(ids);
  return ids;
}

beforeEach(() => {
  resetEngine();
  useLibrary.setState({ items: {}, order: [] });
  useNotes.setState({ list: [], unseen: 0 });
});

describe('converting a list', () => {
  it('makes every image and counts what finished', async () => {
    const q = make();
    await add(q, 'a.jpg', 'b.jpg');
    q.start();
    expect(q.state.phase).toBe('run');
    await idle(q);
    expect(states(q)).toEqual(['done', 'done']);
    expect(q.state.finished).toBe(2);
    expect(engine.processImage).toHaveBeenCalledTimes(2);
  });

  it('starts while files are still being read', async () => {
    const q = make();
    q.add(addFiles(files('a.jpg'), true));
    q.start();
    await idle(q);
    expect(states(q)).toEqual(['done']);
    expect(engine.processImage.mock.calls[0][0]).toMatchObject({ kind: 'JPG', w: 400 });
  });

  it('carries on past a file that cannot be opened, and says why', async () => {
    const q = make();
    q.add(addFiles(files('bad.jpg', 'a.jpg'), true));
    q.start();
    await idle(q);
    expect(states(q)).toEqual(['bad', 'done']);
    expect(q.list()[0].err).toBe('This JPG could not be opened.');
  });

  it('retries only what failed', async () => {
    const q = make();
    await add(q, 'a.jpg', 'b.jpg');
    engine.processImage.mockRejectedValueOnce(new Known('Too large.'));
    q.start();
    await idle(q);
    expect(states(q)).toEqual(['bad', 'done']);
    q.start(q.list().filter((j) => j.state === 'bad'));
    await idle(q);
    expect(states(q)).toEqual(['done', 'done']);
    expect(engine.processImage).toHaveBeenCalledTimes(3);
  });

  it('does not lose images added during a run', async () => {
    const q = make();
    await add(q, 'a.jpg');
    q.start();
    await add(q, 'b.jpg');
    q.start();
    await idle(q);
    expect(states(q)).toEqual(['done', 'done']);
  });

  it('cancels, keeps what is finished, and ignores a late result', async () => {
    const q = make();
    await add(q, 'a.jpg', 'b.jpg');
    let late!: () => void;
    engine.processImage.mockImplementationOnce(
      (it) => new Promise((ok) => (late = () => ok({ blob: new Blob(['late']), w: it.w, h: it.h, note: '' }))),
    );
    q.start();
    await vi.waitFor(() => expect(states(q)).toEqual(['work', 'done']));
    q.cancel();
    late();
    await new Promise((ok) => setTimeout(ok, 10));
    expect(states(q)).toEqual(['stopped', 'done']);
    expect(q.state.phase).toBe('idle');
    q.start();
    await idle(q);
    expect(states(q)).toEqual(['done', 'done']);
  });

  it('pauses and resumes', async () => {
    const q = make();
    await add(q, 'a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg', 'f.jpg', 'g.jpg', 'h.jpg', 'i.jpg', 'j.jpg');
    q.start();
    q.pause();
    await new Promise((ok) => setTimeout(ok, 30));
    expect(q.state.phase).toBe('paused');
    expect(states(q)).toContain('wait');
    q.resume();
    await idle(q);
    expect(states(q).every((s) => s === 'done')).toBe(true);
  });
});

describe('options', () => {
  it('marks results made with earlier options, and makes only those again', async () => {
    const q = make();
    await add(q, 'a.jpg');
    q.setOptions({ format: 'webp' });
    q.start();
    await idle(q);
    expect(q.todo()).toHaveLength(0);
    q.setOptions({ quality: 40 });
    expect(q.todo()).toHaveLength(1);
    q.setOptions({ quality: 82 });
    expect(q.todo()).toHaveLength(0);
  });
  it('does not call a renamed file out of date', async () => {
    const q = make();
    await add(q, 'a.jpg');
    q.start();
    await idle(q);
    q.setOptions({ naming: 'x-{n}' });
    expect(q.todo()).toHaveLength(0);
  });
  it('makes an edited image again', async () => {
    const q = make();
    const [id] = await add(q, 'a.jpg');
    q.start();
    await idle(q);
    patchItem(id, { rev: 1 });
    expect(q.todo()).toHaveLength(1);
  });
  it('keeps clear areas clear unless told otherwise', () => {
    const it1 = { kind: 'PNG', alpha: true } as const;
    const o = { ...baseOptions(), bg: '#123456' };
    expect(optionsFor(it1, { ...o, format: 'png' }).bg).toBe('');
    expect(optionsFor(it1, { ...o, format: 'png', fill: true }).bg).toBe('#123456');
    expect(optionsFor(it1, { ...o, format: 'jpg' }).bg).toBe('#123456');
  });
  it('sends the engine nothing it does not know', () => {
    const o = optionsFor({ kind: 'PNG', alpha: true }, baseOptions());
    expect(o).not.toHaveProperty('naming');
    expect(o).not.toHaveProperty('preset');
    expect(o).not.toHaveProperty('fill');
  });
  it('can follow the original format', () => {
    const same = { ...baseOptions(), format: 'same' as const };
    expect(optionsFor({ kind: 'WebP', alpha: false }, same).format).toBe('webp');
    expect(optionsFor({ kind: 'HEIC', alpha: false }, same).format).toBe('jpg');
    expect(optionsFor({ kind: 'SVG', alpha: true }, same).format).toBe('png');
  });
  it('forgets the preset as soon as one of its options changes', () => {
    const q = make();
    q.setOptions(presetOptions(PRESETS[0]));
    expect(q.state.options).toMatchObject({ preset: 'amazon', format: 'jpg', w: 2000, fit: 'pad', fill: true });
    q.setOptions({ quality: 50 });
    expect(q.state.options.preset).toBe('');
  });
  it('follows new defaults from the settings', () => {
    useSettings.setState({ format: 'avif', naming: '{n}' });
    expect(queues.convert.state.options).toMatchObject({ format: 'avif', naming: '{n}' });
    useSettings.setState({ format: 'png', naming: '{name}' });
  });
});

describe('names', () => {
  const names = (q: ImageQueue) => [...q.names(undefined, undefined, new Date(2026, 11, 5)).values()];
  it('fills in the pattern', async () => {
    const q = make();
    await add(q, 'a.jpg', 'b.png');
    q.setOptions({ format: 'webp', naming: '{date} {name} {n} {w}x{h} {format} {other}' });
    expect(names(q)).toEqual(['2026-12-05 a 1 400x300 webp {other}.webp', '2026-12-05 b 2 400x300 webp {other}.webp']);
  });
  it('never gives two files the same name', async () => {
    const q = make();
    await add(q, 'photo.jpg', 'Photo.png', 'photo.png');
    expect(names(q)).toEqual(['photo.png', 'Photo (2).png', 'photo (3).png']);
  });
  it('uses a typed name, made safe, until it is cleared', async () => {
    const q = make();
    await add(q, 'a.jpg');
    const [j] = q.list();
    q.rename(j.id, ' my/photo: 1 ');
    expect(names(q)).toEqual(['my_photo_ 1.png']);
    q.rename(j.id, '  ');
    expect(names(q)).toEqual(['a.png']);
  });
});

describe('taking images off', () => {
  it('puts them back where they were', async () => {
    const q = make();
    await add(q, 'a.jpg', 'b.jpg', 'c.jpg');
    const order = q.state.order;
    q.remove([q.list()[1]]);
    expect(q.state.order).toHaveLength(2);
    expect(useLibrary.getState().order).toHaveLength(3);
    await undo();
    expect(q.state.order).toEqual(order);
  });
  it('ends the run when the last waiting image is taken off', async () => {
    const q = make();
    await add(q, 'a.jpg');
    engine.processImage.mockImplementationOnce(() => new Promise(() => {}));
    q.start();
    await vi.waitFor(() => expect(states(q)).toEqual(['work']));
    q.remove(q.list());
    expect(q.state.phase).toBe('idle');
  });
  it('follows the workspace, and comes back when that is undone', async () => {
    const q = queues.convert;
    const [id] = await add(q, 'a.jpg');
    q.start();
    await vi.waitFor(() => expect(['done', 'bad']).toContain(q.list()[0].state));
    const before: Job = q.list()[0];
    removeItems([id]);
    expect(q.has(id)).toBe(false);
    expect(getItem(id)).toBeUndefined();
    await undo();
    expect(getItem(id)).toBeDefined();
    expect(q.list()[0]).toEqual(before);
  });
  it('does not list the same image twice', async () => {
    const q = make();
    const ids = await add(q, 'a.jpg');
    q.add(ids);
    expect(q.state.order).toHaveLength(1);
  });
});

describe('adding files', () => {
  it('leaves out hidden system files, and says when there was nothing else', () => {
    expect(addFiles(files('.DS_Store', 'Thumbs.db'))).toEqual([]);
    expect(useNotes.getState().list[0].text).toMatch(/hidden system files/);
    expect(addFiles(files('.DS_Store', 'a.jpg'))).toHaveLength(1);
  });
});
