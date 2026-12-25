/* Files arrive in four ways: the picker, a drop, a paste, or a folder. They all end up here. */
import { create } from 'zustand';
import { addFiles } from './library';

type Take = (ids: string[]) => void;

interface Intake {
  /** Whatever screen is open can ask to receive new images. */
  taker: Take | null;
  over: boolean;
  /** Set while visitors have to sign in first. It gets the files, and nothing opens them. */
  gate: ((files: File[]) => void) | null;
}

export const useIntake = create<Intake>()(() => ({ taker: null, over: false, gate: null }));

let inputs: { file: HTMLInputElement | null; folder: HTMLInputElement | null } = { file: null, folder: null };
let once: Take | null = null;

export const setInputs = (next: typeof inputs): void => {
  inputs = next;
};

export const canPickFolder =
  typeof document !== 'undefined' &&
  'webkitdirectory' in document.createElement('input') &&
  !(typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches);

/** Opens the picker. `then` gets the images instead of the open screen. */
export function pickFiles(kind: 'file' | 'folder' = 'file', then?: Take): void {
  once = then ?? null;
  inputs[kind]?.click();
}

/** Takes files from any source and hands them to whoever should have them. */
export function receive(files: File[], picked = false): void {
  const then = picked ? once : null;
  once = null;
  if (!files.length) return;
  const { taker, gate } = useIntake.getState();
  if (gate) return gate(files);
  const go = then ?? taker;
  const ids = addFiles(files, !!go);
  if (ids.length) go?.(ids);
}

/* Files a visitor chose before signing in. They wait in this page's memory and are never sent anywhere. */
let held: File[] = [];
export const holdFiles = (files: File[]): void => {
  held = files;
};
export function openHeldFiles(): void {
  const files = held;
  held = [];
  receive(files);
}

async function filesIn(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) return [await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no))];
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const all: FileSystemEntry[] = [];
  for (;;) {
    const some = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no));
    if (!some.length) break;
    all.push(...some);
  }
  return (await Promise.all(all.map(filesIn))).flat();
}

/** Everything in a drop, folders included. Must be called before the event handler returns. */
export function filesFromDrop(data: DataTransfer): Promise<File[]> {
  const plain = [...data.files];
  const entries = [...data.items].map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e);
  if (!entries.some((e) => e.isDirectory)) return Promise.resolve(plain);
  return Promise.all(entries.map(filesIn)).then((l) => l.flat());
}
