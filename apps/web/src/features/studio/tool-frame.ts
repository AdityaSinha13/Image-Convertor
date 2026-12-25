/* Most tools were written for version 2.0. Until each is rebuilt, version 3 runs it as it is: 2.0 is opened in a frame
   without its own menu and top bar, and this file connects it to the rest of the app. Both are served from the same
   address, so nothing leaves the browser. The other half is public/embed/bridge.js, which runs inside the frame. */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { Pic } from '@pixelvolt/image-engine';
import { ALL_TOOLS, appPath } from '@/app/tools';
import { openSearch } from '@/app/shell/ui';
import { V2_URL } from '@/app/version-two';
import { ACCOUNTS } from '@/lib/edition';
import { keepLogo, startSession } from '@/lib/session';
import { sessionIsOver, signedIn } from '@/stores/account';
import { addFiles, dropItems, getItem, listItems, patchItem, useLibrary, type ImageItem } from '@/stores/library';
import { keepNote } from '@/stores/notes';
import type { QueueOptions } from '@/stores/queue';
import { queues } from '@/stores/queues';
import { ACCENTS, setSettings, useSettings, type Settings } from '@/stores/settings';

interface Handed {
  id: string;
  file: File;
  name: string;
  edits: ImageItem['edits'];
  rev: number;
}

/** What the bridge offers. */
interface Guest {
  open(path: string): void;
  rest(): void;
  at(): string;
  link(list: Handed[], trusted: boolean): void;
  look(look: { settings: Settings; accents: Record<string, string[]>; tokens: Record<string, string> }): void;
  add(list: Handed[], use: boolean): void;
  remove(ids: string[]): void;
  key(init: KeyboardEventInit): boolean;
  settled(): Promise<void>;
}

export type FrameState = 'loading' | 'ready' | 'failed';
const state = createStore<{ state: FrameState }>(() => ({ state: 'loading' }));
export const useFrameState = (): FrameState => useStore(state, (s) => s.state);

const FRAMED = new Set(ALL_TOOLS.filter((t) => t.milestone).map((t) => t.path));

/* The colours, corners and type of version 3. 2.0 uses the same names for them. */
const TOKENS =
  '--night --violet --magenta --cyan --ember --volt --bg --card --sunk --stage --ink --mute --line --line2 --accent --accent-hi --accent-ink --on-accent --tint --ok --bad --bad-bg --shadow --lift --grain'.split(
    ' ',
  );

let guest: Guest | null = null;
let linked = false;
/** The images the frame already has. */
let known = new Set<string>();
let wanted: string | null = null;
let go: (path: string) => void = () => {};

const hand = ({ id, file, name, edits, rev }: ImageItem): Handed => ({ id, file, name, edits, rev });
const usable = (it: ImageItem | undefined): it is ImageItem => !!it && it.state !== 'bad';

function sendLook(): void {
  if (!guest) return;
  const style = getComputedStyle(document.documentElement);
  const tokens = Object.fromEntries(TOKENS.map((t) => [t, style.getPropertyValue(t).trim()]));
  tokens['--c1'] = style.getPropertyValue('--check1').trim();
  tokens['--c2'] = style.getPropertyValue('--check2').trim();
  guest.look({
    settings: useSettings.getState(),
    accents: Object.fromEntries(Object.entries(ACCENTS).map(([k, a]) => [k, [a.light, a.dark]])),
    tokens,
  });
}

/** What the frame may ask of the app. */
const host = {
  holds: (path: string) => FRAMED.has(path),
  /** The person moved to another tool from inside one. */
  moved(path: string) {
    if (FRAMED.has(path)) wanted = path;
    go(appPath(path));
  },
  home: () => go('/'),
  search: () => openSearch(),
  note: keepNote,
  set: (changes: Partial<Settings>) => setSettings(changes),
  added(files: File[]): string[] {
    const own = files.map((f) => new File([f], f.name, { type: f.type, lastModified: f.lastModified }));
    let ids = addFiles(own, true);
    // Something was left out, such as over the limit, so find out which one
    if (ids.length !== own.length) ids = own.map((f) => listItems().find((it) => it.file === f)?.id ?? '');
    ids.forEach((id) => known.add(id));
    return ids;
  },
  changed(
    id: string,
    changes: Pick<ImageItem, 'name' | 'edits' | 'w' | 'h' | 'alpha'>,
    thumb: Blob | null,
    logo: { key: string; logo: Pic } | null,
  ) {
    const it = getItem(id);
    if (!it) return;
    if (logo) keepLogo(logo.key, logo.logo);
    const edited = JSON.stringify(it.edits) !== JSON.stringify(changes.edits);
    if (!edited) return patchItem(id, { name: changes.name });
    const picture = thumb && { thumbBlob: thumb, thumb: URL.createObjectURL(thumb) };
    if (picture && it.thumb) URL.revokeObjectURL(it.thumb);
    patchItem(id, { ...changes, ...picture, rev: it.rev + 1 });
  },
  removed(ids: string[]) {
    ids.forEach((id) => known.delete(id));
    dropItems(ids);
  },
  convert(ids: string[], options: Partial<QueueOptions>, start: boolean) {
    const { format, quality, bg, fill, mode, w, h, pct, fit, enlarge, maxKB, shrink, preset } = options;
    queues.convert.add(ids);
    queues.convert.setOptions({ format, quality, bg, fill, mode, w, h, pct, fit, enlarge, maxKB, shrink, preset });
    if (start) queues.convert.start();
  },
  failed: () => void fail(),
  async ready(api: Guest) {
    guest = api;
    sendLook();
    if (wanted === null) api.rest();
    else api.open(wanted);
    state.setState({ state: 'ready' });
    const [kind] = await Promise.all([startSession(), api.settled()]);
    if (guest !== api) return;
    // Another tab may hold images that this one cannot see, so then nothing counts as removed
    const list = listItems().filter(usable);
    known = new Set(list.map((it) => it.id));
    api.link(list.map(hand), kind === 'kept' && useSettings.getState().keep);
    linked = true;
  },
};
export type Host = typeof host;

/* Images added or removed on a version 3 screen, or by Undo, reach the frame too */
let due = false;
useLibrary.subscribe((now, before) => {
  if (!linked || now.order === before.order || due) return;
  due = true;
  queueMicrotask(() => {
    due = false;
    if (!guest || !linked) return;
    const { order, items } = useLibrary.getState();
    const fresh = order.filter((id) => !known.has(id) && usable(items[id]));
    const here = new Set(order);
    const gone = [...known].filter((id) => !here.has(id));
    fresh.forEach((id) => known.add(id));
    gone.forEach((id) => known.delete(id));
    if (gone.length) guest.remove(gone);
    if (fresh.length)
      guest.add(
        fresh.map((id) => hand(items[id])),
        false,
      );
  });
});
useSettings.subscribe(() => sendLook());

/** Gives new images to the tool in the frame. */
export function useInTool(ids: string[]): void {
  if (!guest) return;
  ids.forEach((id) => known.add(id));
  guest.add(
    ids
      .map((id) => getItem(id))
      .filter(usable)
      .map(hand),
    true,
  );
}

export const pressInTool = ({ key, code, ctrlKey, shiftKey, altKey, metaKey, repeat }: KeyboardEvent): boolean =>
  !!guest && wanted !== null && guest.key({ key, code, ctrlKey, shiftKey, altKey, metaKey, repeat });

/** Shows a tool, or rests the frame while a version 3 screen is in front. */
export function showTool(path: string | null, navigate: typeof go): void {
  go = navigate;
  wanted = path;
  if (!guest) return;
  if (path === null) guest.rest();
  else if (guest.at() !== path) guest.open(path);
}

/* ---------- Loading ---------- */
let frame: HTMLIFrameElement | null = null;
let slow: ReturnType<typeof setTimeout> | undefined;

export const frameAddress = (path: string): string => `${V2_URL}#${appPath(path)}`;

export function attachFrame(element: HTMLIFrameElement | null): void {
  frame = element;
  if (element) return;
  guest = null;
  linked = false;
  known = new Set();
  clearTimeout(slow);
  state.setState({ state: 'loading' });
}

export function retryFrame(): void {
  if (!frame) return;
  guest = null;
  linked = false;
  state.setState({ state: 'loading' });
  frame.contentWindow?.location.reload();
}

async function fail(): Promise<void> {
  clearTimeout(slow);
  // The server does not hand out the tools once a session is over. After signing in again they open.
  if (ACCOUNTS && (await sessionIsOver().catch(() => false))) {
    await signedIn();
    if (frame) frame.src = frameAddress(wanted ?? '');
    return;
  }
  state.setState({ state: 'failed' });
}

/** Called whenever the frame has loaded a page. */
export function connectFrame(): void {
  const win = frame?.contentWindow as (Window & { pvHost?: Host }) | null | undefined;
  let page: Document | null = null;
  try {
    page = frame?.contentDocument ?? null;
  } catch {
    /* it is showing something from elsewhere */
  }
  if (!win || !page?.getElementById('app')) return void fail();
  win.pvHost = host;
  const base = new URL(`${import.meta.env.BASE_URL}embed/`, document.baseURI).href;
  const look = page.createElement('link');
  look.rel = 'stylesheet';
  look.href = `${base}look.css`;
  const bridge = page.createElement('script');
  bridge.src = `${base}bridge.js`;
  bridge.onerror = () => void fail();
  look.onload = look.onerror = () => page.head.append(bridge);
  page.head.append(look);
  clearTimeout(slow);
  slow = setTimeout(() => !guest && void fail(), 45_000);
}
