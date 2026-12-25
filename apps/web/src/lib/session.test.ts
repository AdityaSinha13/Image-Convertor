import { beforeEach, expect, it, vi } from 'vitest';
import { engine, files, resetEngine } from '../../tests/engine';

vi.mock('@pixelvolt/image-engine', async (original) => ({
  ...(await original<typeof import('@pixelvolt/image-engine')>()),
  inspect: (...a: [string, File]) => engine.inspect(...a),
  processImage: (...a: Parameters<typeof engine.processImage>) => engine.processImage(...a),
}));

/** Loads the whole app state again, as a reload of the page does. The database stays. */
async function visit() {
  vi.resetModules();
  const [library, { queues }, session, { db }, notes, settings] = await Promise.all([
    import('@/stores/library'),
    import('@/stores/queues'),
    import('./session'),
    import('./local-db'),
    import('@/stores/notes'),
    import('@/stores/settings'),
  ]);
  await session.startSession();
  return { ...library, queue: queues.convert, ...session, db, notes: notes.useNotes, ...settings };
}

beforeEach(async () => {
  resetEngine();
  localStorage.clear();
  const { db } = await import('./local-db');
  await db.delete();
});

it('brings back images, finished files, names and options', async () => {
  const a = await visit();
  const ids = a.addFiles(files('a.jpg', 'b.jpg'), true);
  a.queue.setOptions({ format: 'webp', quality: 64 });
  a.queue.add(ids);
  a.queue.start();
  await vi.waitFor(() => expect(a.queue.state.phase).toBe('idle'));
  a.queue.rename(a.queue.state.order[0], 'cover');
  await a.flushSession();
  a.db.close();

  const b = await visit();
  expect(b.listItems().map((i) => i.file.name)).toEqual(['a.jpg', 'b.jpg']);
  // jsdom cannot copy a file's contents into the database. tests/browser checks those in a real browser.
  expect(b.queue.list().map((j) => j.state)).toEqual(['done', 'done']);
  expect(b.queue.state.options).toMatchObject({ format: 'webp', quality: 64 });
  expect([...b.queue.names().values()]).toEqual(['cover.webp', 'b.webp']);
  expect(b.queue.todo()).toHaveLength(0);
  b.db.close();
});

it('offers to finish work that was cut off', async () => {
  const a = await visit();
  engine.processImage.mockImplementation(() => new Promise(() => {}));
  a.queue.add(a.addFiles(files('a.jpg'), true));
  a.queue.start();
  await vi.waitFor(() => expect(a.queue.list()[0].state).toBe('work'));
  await a.flushSession();
  a.db.close();

  resetEngine();
  const b = await visit();
  expect(b.queue.list()[0]).toMatchObject({ state: 'stopped', cut: true });
  expect(b.notes.getState().list[0].text).toBe('1 image was still waiting when the app closed.');
  b.db.close();
});

it('forgets removed images, and everything when keeping is turned off', async () => {
  const a = await visit();
  const [first] = a.addFiles(files('a.jpg', 'b.jpg'), true);
  await vi.waitFor(() => expect(a.listItems().every((i) => i.state === 'ready')).toBe(true));
  await a.flushSession();
  expect(await a.db.blobs.count()).toBe(4);
  a.removeItems([first]);
  await a.flushSession();
  expect(await a.db.images.count()).toBe(1);
  expect(await a.db.blobs.count()).toBe(2);
  a.setSettings({ keep: false });
  await a.forgetSession();
  await a.flushSession();
  expect(await a.db.images.count()).toBe(0);
  expect(await a.db.blobs.count()).toBe(0);
  a.db.close();
});

it('never opens or changes the 2.0 database', async () => {
  const a = await visit();
  a.addFiles(files('a.jpg'), true);
  await a.flushSession();
  expect((await indexedDB.databases()).map((d) => d.name)).toEqual(['pixelvolt-3']);
  a.db.close();
});
