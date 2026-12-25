/** Formats the engine can write. */
export type Format = 'png' | 'jpg' | 'webp' | 'avif' | 'tiff' | 'gif' | 'bmp';

/** What a file really is, read from its bytes. An empty string means it was not recognised. */
export type Kind =
  'PNG' | 'JPG' | 'WebP' | 'AVIF' | 'TIFF' | 'GIF' | 'BMP' | 'HEIC' | 'SVG' | 'ICO' | 'PDF' | 'video' | '';

export interface FormatInfo {
  label: string;
  mime: string;
  alpha: boolean;
  lossy: boolean;
  about: string;
}

export const FORMATS: Record<Format, FormatInfo> = {
  png: {
    label: 'PNG',
    mime: 'image/png',
    alpha: true,
    lossy: false,
    about: 'No quality loss. Keeps transparency.',
  },
  jpg: {
    label: 'JPG',
    mime: 'image/jpeg',
    alpha: false,
    lossy: true,
    about: 'Small photos. No transparency. Some detail is lost.',
  },
  webp: {
    label: 'WebP',
    mime: 'image/webp',
    alpha: true,
    lossy: true,
    about: 'Smaller than JPG. Keeps transparency. Some detail is lost.',
  },
  avif: {
    label: 'AVIF',
    mime: 'image/avif',
    alpha: true,
    lossy: true,
    about: 'Smallest files, slowest to make. Some older apps cannot open it.',
  },
  tiff: {
    label: 'TIFF',
    mime: 'image/tiff',
    alpha: true,
    lossy: false,
    about: 'No quality loss, very large files. Tagged 300 dpi for print.',
  },
  gif: {
    label: 'GIF',
    mime: 'image/gif',
    alpha: true,
    lossy: true,
    about: '256 colours, still image. Transparency is on or off, with no soft edges.',
  },
  bmp: {
    label: 'BMP',
    mime: 'image/bmp',
    alpha: false,
    lossy: false,
    about: 'No quality loss, very large files. No transparency.',
  },
};

export const FORMAT_KEYS = Object.keys(FORMATS) as Format[];

/** The format that writes the same kind of file, where there is one. */
export const FORMAT_OF: Partial<Record<Kind, Format>> = {
  PNG: 'png',
  JPG: 'jpg',
  WebP: 'webp',
  AVIF: 'avif',
  TIFF: 'tiff',
  GIF: 'gif',
  BMP: 'bmp',
};

export const ALPHA_KINDS: ReadonlySet<Kind> = new Set<Kind>([
  'PNG',
  'WebP',
  'AVIF',
  'TIFF',
  'GIF',
  'SVG',
  'HEIC',
  'ICO',
]);

/** Kinds that every supported browser can open inside a worker. */
export const FAST_KINDS: ReadonlySet<Kind> = new Set<Kind>(['PNG', 'JPG', 'WebP', 'AVIF', 'GIF', 'BMP']);

export const ACCEPT = 'image/*,.heic,.heif,.avif,.tif,.tiff,.bmp,.svg,.webp,.jfif';

/** Below 100, a PNG is reduced to this many colours. 0 means no loss. */
export const pngColours = (quality: number): number =>
  quality >= 100 ? 0 : quality >= 90 ? 256 : quality >= 70 ? 128 : quality >= 50 ? 64 : quality >= 30 ? 32 : 16;
