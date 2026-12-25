/* Keeps the open images and the lists, so closing the browser does not lose the session. */
import { canvasBlob, copyCanvas, logos, type Pic } from '@pixelvolt/image-engine';
import { insert, listItems, useLibrary, type ImageItem } from '@/stores/library';
import { notify } from '@/stores/notes';
import type { ImageQueue, Job } from '@/stores/queue';
import { queues, type QueueKey } from '@/stores/queues';
import { useSettings } from '@/stores/settings';
import { db, type ImageRow, type JobRow } from './local-db';
import { many } from './text';

const SAVE_MS = 600;

/* What is already on disk. Items are replaced, never changed, so comparing the object itself is enough. */
const savedItems = new Map<string, { item: ImageItem; position: number }>();
const savedJobs = new Map<string, { job: Job; position: number }>();
const savedOptions = new Map<string, unknown>();

let timer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<void> = Promise.resolve();
let on = false;
let full = false;

const imageRow = (it: ImageItem, position: number): ImageRow => {
  const { id, name, ext, kind, w, h, alpha, note, edits, rev, addedAt, graphic, look, tone, file } = it;
  return {
    id,
    name,
    ext,
    kind,
    w,
    h,
    alpha,
    note,
    edits,
    rev,
    addedAt,
    graphic,
    look,
    tone,
    position,
    fileName: file.name,
  };
};

const jobRow = (j: Job, queue: string, position: number): JobRow => {
  const { out, ...rest } = j;
  let kept: JobRow['out'] = null;
  if (out) {
    const { blob: _blob, ...facts } = out;
    kept = facts;
  }
  return { ...rest, state: j.state === 'work' ? 'wait' : j.state, out: kept, queue, position };
};

async function save(): Promise<void> {
  if (!on || full || !useSettings.getState().keep) return;
  const { items } = useLibrary.getState();
  const images = listItems()
    .map((item, position) => ({ item, position }))
    .filter(({ item, position }) => {
      const s = savedItems.get(item.id);
      return item.state === 'ready' && (s?.item !== item || s.position !== position);
    });
  const goneImages = [...savedItems.keys()].filter((id) => !items[id]);

  const lists = Object.entries(queues) as [QueueKey, ImageQueue][];
  const jobs = lists.flatMap(([key, q]) =>
    q
      .list()
      .map((job, position) => ({ key, job, position }))
      .filter(({ job, position }) => {
        const s = savedJobs.get(job.id);
        return items[job.imageId]?.state === 'ready' && (s?.job !== job || s.position !== position);
      }),
  );
  const live = new Set(lists.flatMap(([, q]) => q.state.order));
  const goneJobs = [...savedJobs.keys()].filter((id) => !live.has(id));

  await db.transaction('rw', db.images, db.jobs, db.blobs, db.meta, async () => {
    await db.images.bulkDelete(goneImages);
    await db.blobs.bulkDelete([
      ...goneImages.flatMap((id) => [`file:${id}`, `thumb:${id}`]),
      ...goneJobs.map((id) => `out:${id}`),
    ]);
    await db.jobs.bulkDelete(goneJobs);
    await db.blobs.bulkPut([
      ...images
        .filter(({ item }) => savedItems.get(item.id)?.item.file !== item.file)
        .flatMap(({ item }) => [
          { id: `file:${item.id}`, blob: item.file as Blob },
          ...(item.thumbBlob ? [{ id: `thumb:${item.id}`, blob: item.thumbBlob }] : []),
        ]),
      ...jobs
        .filter(({ job }) => job.out && !job.out.kept && savedJobs.get(job.id)?.job.out !== job.out)
        .map(({ job }) => ({ id: `out:${job.id}`, blob: job.out!.blob })),
    ]);
    await db.images.bulkPut(images.map(({ item, position }) => imageRow(item, position)));
    await db.jobs.bulkPut(jobs.map(({ key, job, position }) => jobRow(job, key, position)));
    for (const [key, q] of lists)
      if (savedOptions.get(key) !== q.state.options)
        await db.meta.put({ id: `queue:${key}`, options: q.state.options });
  });

  for (const id of goneImages) savedItems.delete(id);
  for (const id of goneJobs) savedJobs.delete(id);
  for (const { item, position } of images) savedItems.set(item.id, { item, position });
  for (const { job, position } of jobs) savedJobs.set(job.id, { job, position });
  for (const [key, q] of lists) savedOptions.set(key, q.state.options);
}

/** Saves now instead of in a moment. */
export function flushSession(): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  chain = chain.then(save).catch((e: unknown) => {
    if (e instanceof Error && /quota/i.test(e.name + e.message)) {
      full = true;
      notify('Storage is full, so new images will not be kept after you close the browser.', { bad: true });
    } else console.warn('PixelVolt: the workspace could not be saved.', e);
  });
  return chain;
}

const soon = () => {
  timer ??= setTimeout(() => void flushSession(), SAVE_MS);
};

async function restore(): Promise<void> {
  const rows = (await db.images.toArray()).sort((a, b) => a.position - b.position);
  const blobs = await db.blobs.bulkGet(rows.flatMap((r) => [`file:${r.id}`, `thumb:${r.id}`]));
  const items: ImageItem[] = [];
  let missing = 0;
  rows.forEach(({ position, fileName, ...row }, i) => {
    const file = blobs[i * 2]?.blob;
    const thumb = blobs[i * 2 + 1]?.blob ?? null;
    if (!file) return void missing++;
    const item: ImageItem = {
      ...row,
      file: new File([file], fileName, { type: file.type }),
      state: 'ready',
      err: '',
      thumbBlob: thumb,
      thumb: thumb ? URL.createObjectURL(thumb) : '',
    };
    items.push(item);
    savedItems.set(item.id, { item, position });
  });
  // Pictures used as watermarks
  for (const key of new Set(items.map((it) => it.edits?.mark.logo).filter((k) => !!k))) {
    const kept = await db.blobs.get(`logo:${key}`);
    if (!kept || logos.has(key!)) continue;
    const picture = await createImageBitmap(kept.blob);
    logos.set(key!, copyCanvas(picture));
    picture.close();
  }
  // Images added while this was loading stay, after the older ones
  insert(items, true);

  const byId = new Map(items.map((it) => [it.id, it]));
  const jobs = (await db.jobs.toArray()).sort((a, b) => a.position - b.position);
  const outs = await db.blobs.bulkGet(jobs.map((j) => `out:${j.id}`));
  const cut = new Map<QueueKey, Job[]>();
  for (const key of Object.keys(queues) as QueueKey[]) {
    const kept = await db.meta.get(`queue:${key}`);
    if (kept) queues[key].store.setState((s) => ({ options: { ...s.options, ...kept.options } }));
  }
  jobs.forEach(({ queue: key, position, ...row }, i) => {
    const q = queues[key as QueueKey];
    const it = byId.get(row.imageId);
    if (!q || !it || q.has(it.id)) return;
    const blob = row.out?.kept ? it.file : outs[i]?.blob;
    const wasWaiting = row.state === 'wait' || row.state === 'work';
    const job: Job = {
      ...row,
      cut: wasWaiting,
      state: wasWaiting ? 'stopped' : row.state === 'done' && !blob ? 'idle' : row.state,
      out: row.state === 'done' && row.out && blob ? { ...row.out, blob } : null,
    };
    q.insert([job]);
    savedJobs.set(job.id, { job, position });
    if (wasWaiting) cut.set(key as QueueKey, [...(cut.get(key as QueueKey) ?? []), job]);
  });

  if (missing)
    notify(
      `${many(missing, 'image')} from last time could not be read and ${missing === 1 ? 'was' : 'were'} left out.`,
      { bad: true },
    );
  for (const [key, list] of cut)
    notify(`${many(list.length, 'image')} ${list.length === 1 ? 'was' : 'were'} still waiting when the app closed.`, {
      action: {
        label: 'Finish now',
        run: () => queues[key].start(queues[key].list().filter((j) => j.cut && j.state === 'stopped')),
      },
    });
}

/** Only one tab keeps the workspace, or two tabs would undo each other's changes. */
async function firstTab(): Promise<boolean> {
  if (!navigator.locks) return true;
  for (let i = 0; i < 4; i++) {
    const mine = await new Promise<boolean>((ok) => {
      navigator.locks
        .request(`${db.name}-workspace`, { ifAvailable: true }, (lock) => {
          ok(!!lock);
          return lock ? new Promise(() => {}) : null;
        })
        .catch(() => ok(true));
    });
    if (mine) return true;
    // A page that has just been reloaded can hold the lock for a moment longer
    await new Promise((ok) => setTimeout(ok, 300));
  }
  return false;
}

export type SessionKind = 'kept' | 'other-tab' | 'unavailable';
let started: Promise<SessionKind> | null = null;

export const startSession = (): Promise<SessionKind> => (started ??= open());

async function open(): Promise<SessionKind> {
  if (!(await firstTab())) return 'other-tab';
  try {
    await db.open();
    if (useSettings.getState().keep) await restore();
  } catch (e) {
    console.warn('PixelVolt: storage is not available.', e);
    notify('Storage is blocked in this browser, so your images are kept for this visit only.', { bad: true });
    return 'unavailable';
  }
  on = true;
  useLibrary.subscribe(soon);
  for (const q of Object.values(queues)) q.store.subscribe(soon);
  addEventListener('pagehide', () => void flushSession());
  soon();
  return 'kept';
}

/** A watermark picture made in the photo editor. Edits only hold its key. */
export function keepLogo(key: string, picture: Pic): void {
  if (logos.has(key)) return;
  const copy = copyCanvas(picture);
  logos.set(key, copy);
  if (!on || !useSettings.getState().keep) return;
  void canvasBlob(copy, 'image/png')
    .then((blob) => db.blobs.put({ id: `logo:${key}`, blob }))
    .catch(() => {});
}

/** Erases what is kept for next time. The open images stay open for this visit. */
export async function forgetSession(): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  await chain;
  await Promise.all([db.images.clear(), db.jobs.clear(), db.blobs.clear(), db.meta.clear()]);
  savedItems.clear();
  savedJobs.clear();
  savedOptions.clear();
}
