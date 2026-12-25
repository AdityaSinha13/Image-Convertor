import type { Edits } from '../pixels/edits';
import type { Look } from '../pixels/look';
import type { Kind } from './formats';

/** What the engine needs to know about an open image. */
export interface SourceImage {
  /** Stays the same for as long as the file does. */
  id: string;
  file: Blob & { name?: string };
  kind: Kind;
  w: number;
  h: number;
  alpha: boolean;
  edits: Edits | null;
  /** Goes up by one with each edit, so that finished results are not reused by mistake. */
  rev: number;
  /** Something the person should know, such as "First frame only". */
  note: string;
}

export interface Inspection extends Look {
  kind: Kind;
  w: number;
  h: number;
  note: string;
  thumb: Blob;
}
