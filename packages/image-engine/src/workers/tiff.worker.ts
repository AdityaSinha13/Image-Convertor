/// <reference path="../types/vendor.d.ts" />
import { decode, decodeImage, encodeImage, toRGBA8 } from 'utif2';
import type { CodecArgs } from './protocol';
import { serve } from './serve';

serve({
  decode({ buf, pixels }: CodecArgs<'tiff', 'decode'>) {
    const pages = decode(buf).filter((p) => p.t256);
    const p = pages[0];
    if (!p) throw new Error('empty');
    if (p.t256![0] * p.t257![0] > pixels) throw new Error('TOOBIG');
    decodeImage(buf, p);
    if (!p.width || !p.data?.length) throw new Error('empty');
    const rgba = toRGBA8(p);
    const r = (rgba.buffer.byteLength === rgba.length ? rgba.buffer : rgba.slice().buffer) as ArrayBuffer;
    return { r: { w: p.width, h: p.height, pages: pages.length, orient: p.t274?.[0] ?? 1, buf: r }, move: [r] };
  },
  encode({ buf, w, h, alpha }: CodecArgs<'tiff', 'encode'>) {
    const r = encodeImage(buf, w, h, {
      t282: [[300, 1]],
      t283: [[300, 1]],
      t296: [2],
      t305: ['PixelVolt'],
      t338: [alpha ? 2 : 0],
    });
    return { r: { buf: r }, move: [r] };
  },
});
