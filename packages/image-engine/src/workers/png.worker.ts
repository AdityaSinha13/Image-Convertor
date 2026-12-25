/// <reference path="../types/vendor.d.ts" />
import { encode } from 'upng-js';
import type { CodecArgs } from './protocol';
import { serve } from './serve';

serve({
  encode({ buf, w, h, colours }: CodecArgs<'png', 'encode'>) {
    const r = encode([buf], w, h, colours);
    return { r: { buf: r }, move: [r] };
  },
});
