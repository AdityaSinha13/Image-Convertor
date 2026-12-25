import { describe, expect, it } from 'vitest';
import { blurPixels, NO_ADJUST, toneTables } from '../src/pixels/adjust';
import { adjustmentsOf, finalSize, freshEdits, pictureSize } from '../src/pixels/edits';
import { planSize, type SizeOptions } from '../src/pixels/resize';

const size = (o: Partial<SizeOptions>): SizeOptions => ({
  mode: 'none',
  w: 0,
  h: 0,
  fit: 'inside',
  enlarge: false,
  ...o,
});
const shape = (sw: number, sh: number, o: Partial<SizeOptions>) => {
  const { cw, ch } = planSize(sw, sh, size(o));
  return [cw, ch];
};

describe('planSize', () => {
  it('keeps the size by default', () => expect(shape(800, 600, {})).toEqual([800, 600]));
  it('limits the longest side', () => {
    expect(shape(4000, 3000, { mode: 'max', w: 1000 })).toEqual([1000, 750]);
    expect(shape(3000, 4000, { mode: 'max', w: 1000 })).toEqual([750, 1000]);
  });
  it('enlarges only when asked', () => {
    expect(shape(100, 50, { mode: 'max', w: 1000 })).toEqual([100, 50]);
    expect(shape(100, 50, { mode: 'max', w: 1000, enlarge: true })).toEqual([1000, 500]);
  });
  it('fits inside a box, with one side left open', () => {
    expect(shape(1000, 500, { mode: 'box', w: 100, h: 100 })).toEqual([100, 50]);
    expect(shape(1000, 500, { mode: 'box', h: 100 })).toEqual([200, 100]);
  });
  it('pads to the exact size and centres the picture', () => {
    expect(planSize(1000, 500, size({ mode: 'box', w: 200, h: 200, fit: 'pad' }))).toEqual({
      cw: 200,
      ch: 200,
      dx: 0,
      dy: 50,
      dw: 200,
      dh: 100,
    });
  });
  it('crops to the exact size', () => {
    const p = planSize(1000, 500, size({ mode: 'box', w: 200, h: 200, fit: 'cover' }));
    expect(p).toMatchObject({ cw: 200, ch: 200, dw: 400, dh: 200, dx: -100 });
  });
  it('keeps the shape when a crop would need enlarging', () => {
    expect(shape(100, 100, { mode: 'box', w: 400, h: 200, fit: 'cover' })).toEqual([100, 50]);
  });
  it('never makes a side of nothing', () => expect(shape(10000, 1, { mode: 'percent', pct: 5 })).toEqual([500, 1]));
});

describe('edits', () => {
  it('knows the finished size', () => {
    const e = { ...freshEdits(), rot: 1, crop: { x: 0, y: 0, w: 0.5, h: 0.5 } };
    expect(pictureSize(400, 200, e)).toEqual([100, 200]);
    expect(finalSize(400, 200, { ...e, border: 10 })).toEqual([120, 220]);
  });
  it('gives each picture its own copy', () => {
    freshEdits().adj.exposure = 50;
    expect(freshEdits().adj.exposure).toBe(0);
  });
  it('adds a filter to the adjustments, at its strength, within limits', () => {
    const e = freshEdits();
    e.filter = 'vivid';
    e.strength = 50;
    e.adj.saturation = 95;
    expect(adjustmentsOf(e)).toMatchObject({ saturation: 100, contrast: 6 });
  });
});

describe('tone', () => {
  it('changes nothing when every setting is zero', () => {
    const { R, G, B, m } = toneTables(NO_ADJUST);
    const same = Array.from({ length: 256 }, (_, i) => i);
    for (const t of [R, G, B]) expect([...t]).toEqual(same);
    expect(m.map((v) => Math.round(v * 1e9) / 1e9)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });
  it('blurs without dark edges around clear areas', () => {
    const px = new Uint8ClampedArray(9 * 4);
    px.set([200, 100, 50, 255], 4 * 4); // one solid pixel in a clear square
    const out = blurPixels(px, 3, 3, 1);
    expect(out[0 + 3]).toBeGreaterThan(0);
    expect(Math.abs(out[0] - 200)).toBeLessThan(12);
  });
});
