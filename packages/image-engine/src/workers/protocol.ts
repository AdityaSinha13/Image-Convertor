import type { GpuReport } from '../pixels/gpu';
import type { Format, Kind } from '../core/formats';
import type { Edits } from '../pixels/edits';
import type { Look } from '../pixels/look';
import type { SizeOptions } from '../pixels/resize';

/** Everything that decides how a finished file is made. */
export interface OutputOptions extends SizeOptions {
  format: Format;
  quality: number;
  /** Fill colour for clear areas. Empty keeps them clear where the format can. */
  bg: string;
  /** Upper limit in KB. 0 means none. */
  maxKB: number;
  /** Allow smaller dimensions when lower quality is not enough to meet the limit. */
  shrink: boolean;
}

export type FitNote = '' | 'QUALITY' | 'SMALLER';

export interface Made {
  blob: Blob;
  w: number;
  h: number;
  q: number;
  note: FitNote;
}

/** Pixels for a codec worker, when the browser cannot write the format itself. */
export interface RawPixels {
  buf: ArrayBuffer;
  w: number;
  h: number;
  q: number;
  alpha?: boolean;
}

export interface ImageJobs {
  setup: { args: { gpu: 'auto' | 'on' | 'off'; pixels: number }; result: true };
  look: {
    args: { key: string; blob: Blob; kind: Kind };
    result: Look & { w: number; h: number; frames: number; thumb: Blob };
  };
  make: {
    args: {
      key: string;
      blob: Blob;
      edits: Edits | null;
      o: OutputOptions;
      overlay?: ImageBitmap | null;
      pixels: boolean;
    };
    result: Made | RawPixels;
  };
  save: { args: { bmp: ImageBitmap; o: OutputOptions; pixels: boolean }; result: Made | RawPixels };
  speed: { args: Record<string, never>; result: GpuReport };
  drop: { args: Record<string, never>; result: true };
}

export type ImageJob = keyof ImageJobs;

export interface CodecJobs {
  avif: { encode: { args: { buf: ArrayBuffer; w: number; h: number; quality: number }; result: { buf: ArrayBuffer } } };
  webp: { encode: { args: { buf: ArrayBuffer; w: number; h: number; quality: number }; result: { buf: ArrayBuffer } } };
  png: { encode: { args: { buf: ArrayBuffer; w: number; h: number; colours: number }; result: { buf: ArrayBuffer } } };
  gif: { encode: { args: { buf: ArrayBuffer; w: number; h: number; alpha: boolean }; result: { buf: ArrayBuffer } } };
  tiff: {
    encode: { args: { buf: ArrayBuffer; w: number; h: number; alpha: boolean }; result: { buf: ArrayBuffer } };
    decode: {
      args: { buf: ArrayBuffer; pixels: number };
      result: { buf: ArrayBuffer; w: number; h: number; pages: number; orient: number };
    };
  };
}

export type CodecName = keyof CodecJobs;
export type CodecOp<N extends CodecName> = keyof CodecJobs[N] & string;
export type CodecArgs<N extends CodecName, O extends CodecOp<N>> = CodecJobs[N][O] extends { args: infer A }
  ? A
  : never;
export type CodecResult<N extends CodecName, O extends CodecOp<N>> = CodecJobs[N][O] extends { result: infer R }
  ? R
  : never;

export interface Request {
  id: number;
  job: string;
  args: unknown;
}

export type Reply =
  { id: number; p: number } | { id: number; r: unknown } | { id: number; error: string; known: boolean };
