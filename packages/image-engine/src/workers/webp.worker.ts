import createEncoder from '@jsquash/webp/codec/enc/webp_enc.js';
import wasm from '@jsquash/webp/codec/enc/webp_enc.wasm?url';
import type { CodecArgs } from './protocol';
import { serve } from './serve';

const ready = createEncoder({ noInitialRun: true, locateFile: () => wasm });

serve({
  async encode({ buf, w, h, quality }: CodecArgs<'webp', 'encode'>) {
    const out = (await ready).encode(new Uint8Array(buf) as unknown as BufferSource, w, h, {
      quality,
      target_size: 0,
      target_PSNR: 0,
      method: 4,
      sns_strength: 50,
      filter_strength: 60,
      filter_sharpness: 0,
      filter_type: 1,
      partitions: 0,
      segments: 4,
      pass: 1,
      show_compressed: 0,
      preprocessing: 0,
      autofilter: 0,
      partition_limit: 0,
      alpha_compression: 1,
      alpha_filtering: 1,
      alpha_quality: 100,
      lossless: 0,
      exact: 0,
      image_hint: 0,
      emulate_jpeg_size: 0,
      thread_level: 0,
      low_memory: 0,
      near_lossless: 100,
      use_delta_palette: 0,
      use_sharp_yuv: 0,
    });
    if (!out) throw new Error('encode');
    const r = out.slice().buffer as ArrayBuffer;
    return { r: { buf: r }, move: [r] };
  },
});
