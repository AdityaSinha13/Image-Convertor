/* Settings and presets follow the account. Each change is sent on its own, so two devices do not undo each other. */
import type { AccountSettings } from '@pixelvolt/shared';
import { api, isApiError } from '@/lib/api';
import { DEFAULTS, setSettings, useSettings, type Settings } from './settings';

/** What belongs to the person. The rest, such as how many images run at once, belongs to the device. */
const SHARED = [
  'theme',
  'accent',
  'format',
  'quality',
  'svgSide',
  'naming',
  'auto',
  'autoSave',
  'saveAs',
  'bg',
  'keys',
  'presets',
] as const satisfies readonly (keyof AccountSettings & keyof Settings)[];
type Key = (typeof SHARED)[number];

/** Whose settings this browser holds, and which of them the server has not been told yet. */
interface Holder {
  id: string;
  unsent: Key[];
}
const HOLDER_KEY = 'pixelvolt-3-holder';

const pick = (s: Settings, keys: readonly Key[] = SHARED): AccountSettings =>
  Object.fromEntries(keys.map((k) => [k, s[k]])) as never;
function readHolder(): Holder | null {
  try {
    const h = JSON.parse(localStorage.getItem(HOLDER_KEY) ?? 'null') as Holder | null;
    return h && { id: h.id, unsent: SHARED.filter((k) => h.unsent.includes(k)) };
  } catch {
    return null;
  }
}
function writeHolder(h: Holder | null): void {
  try {
    if (h) localStorage.setItem(HOLDER_KEY, JSON.stringify(h));
    else localStorage.removeItem(HOLDER_KEY);
  } catch {
    /* Storage is off, so a change has to be sent before the page closes */
  }
}

/** The defaults for everything personal. The look and the choices of the device stay. */
const fresh = (here: Settings): Settings => ({
  ...here,
  ...pick(structuredClone(DEFAULTS)),
  theme: here.theme,
  accent: here.accent,
});

let holder: Holder | null = null;
/** The settings as they were when this last looked. */
let seen: AccountSettings | null = null;
/** The server has the whole set. Until then everything has to be sent at once. */
let complete = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Sends what the server has not been told yet. */
export async function flushSettings(): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  if (!holder || (complete && !holder.unsent.length)) return;
  const mine = holder;
  const sending = complete ? mine.unsent : [...SHARED];
  mine.unsent = [];
  try {
    await api.patch('/users/me/settings', pick(useSettings.getState(), sending));
    complete = true;
  } catch (e) {
    // Kept for the next change or the next visit
    mine.unsent = [...new Set([...mine.unsent, ...sending])];
    if (!isApiError(e, 'OFFLINE', 'NOT_SIGNED_IN')) console.warn('PixelVolt: the settings were not saved.', e);
  }
  if (holder === mine) writeHolder(mine);
}

useSettings.subscribe((now) => {
  if (!holder || !seen) return;
  const before = seen;
  const changed = SHARED.filter((k) => now[k] !== before[k]);
  if (!changed.length) return;
  seen = pick(now);
  holder.unsent = [...new Set([...holder.unsent, ...changed])];
  // Written down at once, so closing the page right after a change does not lose it
  writeHolder(holder);
  timer ??= setTimeout(() => void flushSettings(), 700);
});

/** Puts the person's own settings in place. A new account starts with the look that was chosen on the home page. */
export function adoptSettings(id: string, saved: AccountSettings | null): void {
  const here = useSettings.getState();
  const last = readHolder();
  const mine = last?.id === id;
  const unsent = mine ? last.unsent : [];
  const start = mine ? here : fresh(here);
  holder = null;
  setSettings(saved ? { ...start, ...saved, ...pick(here, unsent) } : start);
  holder = { id, unsent };
  seen = pick(useSettings.getState());
  complete = !!saved;
  writeHolder(holder);
  void flushSettings();
}

/** Leaves only the look behind for the next person on this browser. */
export function forgetSettings(): void {
  if (!holder && !readHolder()) return;
  clearTimeout(timer);
  timer = undefined;
  holder = null;
  seen = null;
  setSettings(fresh(useSettings.getState()));
  writeHolder(null);
}
