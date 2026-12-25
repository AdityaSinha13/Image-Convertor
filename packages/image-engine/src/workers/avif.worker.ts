import createEncoder from '@jsquash/avif/codec/enc/avif_enc.js';
import wasm from '@jsquash/avif/codec/enc/avif_enc.wasm?url';
import type { CodecArgs } from './protocol';
import { serve } from './serve';

const ready = createEncoder({ noInitialRun: true, locateFile: () => wasm });

serve({
  async encode({ buf, w, h, quality }: CodecArgs<'avif', 'encode'>) {
    const out = (await ready).encode(new Uint8Array(buf) as unknown as BufferSource, w, h, {
      quality,
      qualityAlpha: -1,
      denoiseLevel: 0,
      tileColsLog2: 0,
      tileRowsLog2: 0,
      speed: w * h > 3e6 ? 9 : 7,
      subsample: quality > 88 ? 3 : 1,
      chromaDeltaQ: false,
      sharpness: 0,
      tune: 0,
      enableSharpYUV: false,
      bitDepth: 8,
      lossless: false,
    });
    if (!out) throw new Error('encode');
    const r = out.slice().buffer as ArrayBuffer;
    return { r: { buf: r }, move: [r] };
  },
});
