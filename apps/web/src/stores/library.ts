/* The open images. Every tool works on this one list. */
import {
  explain,
  inspect,
  LIMITS,
  newId,
  results,
  scheduler,
  Stopped,
  type Inspection,
  type SourceImage,
} from '@pixelvolt/image-engine';
import { create } from 'zustand';
import { many, short } from '@/lib/text';
import { notify } from './notes';

export interface ImageItem extends SourceImage, Pick<Inspection, 'graphic' | 'look' | 'tone'> {
  file: File;
  /** Name without the extension. The person can change it. */
  name: string;
  ext: string;
  state: 'load' | 'ready' | 'bad';
  /** Why it could not be opened. */
  err: string;
  /** Address of a small picture. */
  thumb: string;
  thumbBlob: Blob | null;
  addedAt: number;
}

interface Library {
  items: Record<string, ImageItem>;
  order: string[];
}

export const useLibrary = create<Library>()(() => ({ items: {}, order: [] }));

export const itemName = (it: Pick<ImageItem, 'name' | 'ext'>): string => it.name + (it.ext ? '.' + it.ext : '');
export const getItem = (id: string): ImageItem | undefined => useLibrary.getState().items[id];
export const listItems = (s: Library = useLibrary.getState()): ImageItem[] => s.order.map((id) => s.items[id]);

const waiting = new Map<string, () => void>();
const readiness = new Map<string, Promise<void>>();

/** Settles once the image has been read, whether or not it could be opened. */
export const whenRead = (id: string): Promise<void> => readiness.get(id) ?? Promise.resolve();

export function patchItem(id: string, changes: Partial<ImageItem>): void {
  useLibrary.setState((s) => (s.items[id] ? { items: { ...s.items, [id]: { ...s.items[id], ...changes } } } : s));
}

type Listener = (ids: string[]) => void;
const removed = new Set<Listener>();
const restored = new Set<Listener>();
/** Called when images leave the library, and again if that is undone. */
export function onLibraryChange(gone: Listener, back: Listener): void {
  removed.add(gone);
  restored.add(back);
}

const blank = (file: File): ImageItem => ({
  id: newId(),
  file,
  name: file.name.replace(/\.[^.]+$/, '') || 'image',
  ext: (/\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1] ?? '').toLowerCase(),
  state: 'load',
  err: '',
  kind: '',
  w: 0,
  h: 0,
  alpha: false,
  graphic: false,
  look: [],
  tone: [0, 0, 0],
  thumb: '',
  thumbBlob: null,
  note: '',
  edits: null,
  rev: 0,
  addedAt: Date.now(),
});

/** Adds files and returns their ids at once. Each one is checked and measured in the background. */
export function addFiles(files: Iterable<File>, quiet = false): string[] {
  const added: ImageItem[] = [];
  let hidden = 0;
  let over = 0;
  const held = useLibrary.getState().order.length;
  for (const file of files) {
    if (/^(\.|Thumbs\.db$|desktop\.ini$)/i.test(file.name)) hidden++;
    else if (held + added.length >= LIMITS.count) over++;
    else added.push(blank(file));
  }
  if (over) notify(`The workspace holds up to ${LIMITS.count} images, so ${over} were left out.`, { bad: true });
  else if (!added.length)
    notify(hidden ? 'Only hidden system files were found there.' : 'No files were found there.', { bad: true });
  else if (!quiet) notify(`${many(added.length, 'image')} added`);
  if (!added.length) return [];
  insert(added);
  added.forEach(read);
  return added.map((it) => it.id);
}

/** Puts finished items straight into the list, as when last time's workspace is opened again. */
export function insert(list: ImageItem[], first = false): void {
  useLibrary.setState((s) => {
    const items = { ...s.items };
    for (const it of list) items[it.id] = it;
    const ids = list.map((it) => it.id);
    return { items, order: first ? [...ids, ...s.order] : [...s.order, ...ids] };
  });
}

/** Several files are read at once, in workers. Each is one task, so a bad file never holds up the rest. */
function read({ id, file }: ImageItem): void {
  readiness.set(id, new Promise((ok) => waiting.set(id, ok)));
  scheduler
    .add<Inspection>({
      type: 'thumbnail',
      label: file.name,
      group: 'import',
      priority: 5,
      cost: 6e6,
      run: (task) => inspect(id, file, task as never),
    })
    .done.then(
      ({ thumb, ...found }) =>
        patchItem(id, { ...found, thumbBlob: thumb, thumb: URL.createObjectURL(thumb), state: 'ready' }),
      (e: unknown) =>
        patchItem(id, {
          state: 'bad',
          err: e instanceof Stopped ? 'Reading this file was cancelled.' : explain(e),
        }),
    )
    .finally(() => {
      waiting.get(id)?.();
      waiting.delete(id);
      readiness.delete(id);
    });
}

/** Takes images out without a message, because a tool has already shown one and holds the way back. */
export function dropItems(ids: string[]): void {
  const { items } = useLibrary.getState();
  const gone = new Set(ids.filter((id) => items[id]));
  if (!gone.size) return;
  useLibrary.setState((s) => ({
    items: Object.fromEntries(Object.entries(s.items).filter(([id]) => !gone.has(id))),
    order: s.order.filter((id) => !gone.has(id)),
  }));
  removed.forEach((f) => f([...gone]));
  for (const id of gone) if (items[id].thumb) URL.revokeObjectURL(items[id].thumb);
  results.forget([...gone]);
}

const UNDO_MS = 9000;

export function removeItems(ids: string[]): void {
  const before = useLibrary.getState();
  const gone = ids.filter((id) => before.items[id]);
  if (!gone.length) return;
  const kept = new Set(gone);
  const items = { ...before.items };
  for (const id of gone) delete items[id];
  useLibrary.setState({ items, order: before.order.filter((id) => !kept.has(id)) });
  removed.forEach((f) => f(gone));
  // The files are let go only once undoing is no longer possible
  const release = setTimeout(() => {
    for (const id of gone) if (before.items[id].thumb) URL.revokeObjectURL(before.items[id].thumb);
    results.forget(gone);
  }, UNDO_MS);
  notify(
    gone.length === 1 ? `Removed ${short(before.items[gone[0]].file.name)}` : `${many(gone.length, 'image')} removed`,
    {
      action: {
        label: 'Undo',
        run() {
          clearTimeout(release);
          useLibrary.setState((now) => {
            const back = new Set([...now.order, ...gone]);
            const old = before.order.filter((id) => back.has(id));
            const newer = now.order.filter((id) => !before.items[id]);
            const all = { ...now.items };
            for (const id of gone) all[id] = before.items[id];
            return { items: all, order: [...old, ...newer] };
          });
          for (const id of gone) if (before.items[id].state === 'load') read(before.items[id]);
          restored.forEach((f) => f(gone));
        },
      },
    },
  );
}
