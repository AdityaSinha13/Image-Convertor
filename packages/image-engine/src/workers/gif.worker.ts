/// <reference path="../types/vendor.d.ts" />
import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import type { CodecArgs } from './protocol';
import { serve } from './serve';

serve({
  encode({ buf, w, h, alpha }: CodecArgs<'gif', 'encode'>) {
    const px = new Uint8Array(buf);
    const format = alpha ? 'rgba4444' : 'rgb565';
    const palette = quantize(px, 256, { format, oneBitAlpha: alpha ? 127 : false, clearAlpha: true });
    const index = applyPalette(px, palette, format);
    const clear = alpha ? palette.findIndex((c) => c[3] === 0) : -1;
    const g = GIFEncoder();
    g.writeFrame(index, w, h, { palette, transparent: clear >= 0, transparentIndex: Math.max(0, clear) });
    g.finish();
    const r = g.bytes().slice().buffer as ArrayBuffer;
    return { r: { buf: r }, move: [r] };
  },
});
