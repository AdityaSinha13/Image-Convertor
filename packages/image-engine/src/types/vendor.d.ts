/* Types for the parts of these libraries that the workers use. They ship none of their own. */

declare module 'utif2' {
  export interface Ifd {
    [tag: `t${number}`]: number[] | undefined;
    width: number;
    height: number;
    data: Uint8Array;
  }
  export function decode(buffer: ArrayBuffer): Ifd[];
  export function decodeImage(buffer: ArrayBuffer, ifd: Ifd): void;
  export function toRGBA8(ifd: Ifd): Uint8Array;
  export function encodeImage(
    rgba: ArrayBuffer,
    width: number,
    height: number,
    metadata?: Record<string, unknown>,
  ): ArrayBuffer;
}

declare module 'upng-js' {
  export function encode(frames: ArrayBuffer[], width: number, height: number, colours: number): ArrayBuffer;
}

declare module 'gifenc' {
  export type Palette = number[][];
  export function quantize(
    rgba: Uint8Array,
    maxColors: number,
    options?: { format?: string; oneBitAlpha?: boolean | number; clearAlpha?: boolean },
  ): Palette;
  export function applyPalette(rgba: Uint8Array, palette: Palette, format?: string): Uint8Array;
  export function GIFEncoder(): {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options: { palette: Palette; transparent?: boolean; transparentIndex?: number },
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  };
}
