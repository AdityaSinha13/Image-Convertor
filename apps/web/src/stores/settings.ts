import type { Fit, Format, SizeMode } from '@pixelvolt/image-engine';
import { create } from 'zustand';

export interface Preset {
  id: string;
  name: string;
  format: Format;
  quality: number;
  mode: Exclude<SizeMode, 'percent'>;
  w: number;
  h: number;
  fit: Fit;
  /** Empty keeps clear areas clear. */
  bg: string;
  enlarge: boolean;
  maxKB: number;
  note: string;
}

export const PRESETS: readonly Preset[] = [
  {
    id: 'amazon',
    name: 'Amazon Product Listing',
    format: 'jpg',
    quality: 90,
    mode: 'box',
    w: 2000,
    h: 2000,
    fit: 'pad',
    bg: '#ffffff',
    enlarge: false,
    maxKB: 0,
    note: 'White square canvas. Check the current image rules for your category.',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    format: 'jpg',
    quality: 88,
    mode: 'box',
    w: 1080,
    h: 1350,
    fit: 'inside',
    bg: '#ffffff',
    enlarge: false,
    maxKB: 0,
    note: 'Fits a tall feed post without cropping.',
  },
  {
    id: 'web',
    name: 'Website Optimization',
    format: 'webp',
    quality: 78,
    mode: 'max',
    w: 1920,
    h: 0,
    fit: 'inside',
    bg: '',
    enlarge: false,
    maxKB: 0,
    note: 'Small files that keep transparency.',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    format: 'jpg',
    quality: 82,
    mode: 'max',
    w: 1600,
    h: 0,
    fit: 'inside',
    bg: '#ffffff',
    enlarge: false,
    maxKB: 1000,
    note: 'Quick to send. WhatsApp may still compress it again.',
  },
  {
    id: 'print',
    name: 'High-Resolution Print',
    format: 'tiff',
    quality: 100,
    mode: 'none',
    w: 0,
    h: 0,
    fit: 'inside',
    bg: '',
    enlarge: false,
    maxKB: 0,
    note: 'Full size, no quality loss, tagged 300 dpi. Colours stay sRGB, not CMYK.',
  },
  {
    id: 'logo',
    name: 'Transparent Logo',
    format: 'png',
    quality: 100,
    mode: 'max',
    w: 2000,
    h: 0,
    fit: 'inside',
    bg: '',
    enlarge: false,
    maxKB: 0,
    note: 'Keeps the see-through background.',
  },
];

/** Each accent has one shade for the light theme and one for the dark. `on` is the text on the dark one, when not white. */
export const ACCENTS = {
  volt: { label: 'PixelVolt', light: '#22508d', dark: '#f3b62b', on: '#1c1604' },
  indigo: { label: 'Indigo', light: '#4b40e0', dark: '#665bf2' },
  violet: { label: 'Violet', light: '#7434db', dark: '#8149ee' },
  blue: { label: 'Blue', light: '#1d5fd6', dark: '#2c6be0' },
  teal: { label: 'Teal', light: '#0b7268', dark: '#0e7a6f' },
  rose: { label: 'Rose', light: '#c02561', dark: '#cb326c' },
  graphite: { label: 'Graphite', light: '#3b3b46', dark: '#62626f' },
} as const satisfies Record<string, { label: string; light: string; dark: string; on?: string }>;
export type Accent = keyof typeof ACCENTS;

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  accent: Accent;
  format: Format;
  quality: number;
  svgSide: number;
  naming: string;
  /** Convert as soon as images are added. */
  auto: boolean;
  /** Download when a list finishes. */
  autoSave: boolean;
  saveAs: 'zip' | 'files';
  /** Fill colour when transparency is lost. */
  bg: string;
  /** Single-key shortcuts. */
  keys: boolean;
  /** The menu is folded to icons. */
  rail: boolean;
  /** Keep open images and lists for the next visit. */
  keep: boolean;
  /** Images worked on at once. */
  lanes: 'auto' | number;
  presets: Preset[];
}

export const DEFAULTS: Settings = {
  theme: 'dark',
  accent: 'volt',
  format: 'png',
  quality: 82,
  svgSide: 2000,
  naming: '{name}',
  auto: true,
  autoSave: false,
  saveAs: 'zip',
  bg: '#ffffff',
  keys: true,
  rail: false,
  keep: true,
  lanes: 'auto',
  presets: [...PRESETS],
};

export const SETTINGS_KEY = 'pixelvolt-3';
const OLD_KEY = 'pixelvolt';

/** Takes only the values whose kind is right, so an old or damaged copy can never break the app. */
export function readSettings(raw: unknown): Settings {
  const out = structuredClone(DEFAULTS);
  if (!raw || typeof raw !== 'object') return out;
  const from = raw as Record<string, unknown>;
  const to = out as unknown as Record<string, unknown>;
  for (const [k, standard] of Object.entries(DEFAULTS)) {
    const v = from[k];
    if (typeof v === typeof standard && Array.isArray(v) === Array.isArray(standard)) to[k] = v;
  }
  const lanes = from.lanes ?? (from.performance as { lanes?: unknown } | undefined)?.lanes;
  if (lanes === 'auto' || (Number(lanes) >= 1 && Number(lanes) <= 8))
    out.lanes = lanes === 'auto' ? 'auto' : Number(lanes);
  if (!(out.accent in ACCENTS)) out.accent = DEFAULTS.accent;
  if (!['system', 'light', 'dark'].includes(out.theme)) out.theme = DEFAULTS.theme;
  out.presets = out.presets.filter((p) => p?.id && p.name && p.format);
  return out;
}

function load(): Settings {
  try {
    // Settings from 2.0 at the same address are copied the first time. The old ones are only read.
    const saved = localStorage.getItem(SETTINGS_KEY) ?? localStorage.getItem(OLD_KEY);
    return readSettings(saved ? JSON.parse(saved) : null);
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export const useSettings = create<Settings>()(() => load());

export function setSettings(changes: Partial<Settings>): void {
  useSettings.setState(changes);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(useSettings.getState()));
  } catch {
    /* Storage is off. The change still works until the page is closed. */
  }
}

const systemDark = (): boolean => matchMedia('(prefers-color-scheme:dark)').matches;
export const isDark = (theme: Settings['theme']): boolean => (theme === 'system' ? systemDark() : theme === 'dark');
export const toggleTheme = (): void => setSettings({ theme: isDark(useSettings.getState().theme) ? 'light' : 'dark' });

/** Puts the theme and accent on the page. */
export function applyLook({ theme, accent }: Pick<Settings, 'theme' | 'accent'>): void {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.mode;
  else root.dataset.mode = theme;
  root.style.setProperty('--al', ACCENTS[accent].light);
  root.style.setProperty('--ad', ACCENTS[accent].dark);
  const { on = '#fff' } = ACCENTS[accent] as { on?: string };
  root.style.setProperty('--on-accent', `light-dark(#fff, ${on})`);
}
