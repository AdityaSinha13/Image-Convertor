/* A stand-in for the two engine calls that need a real browser. Everything else in the engine is the real thing. */
import type { Inspection, Output, ProcessOptions, SourceImage } from '@pixelvolt/image-engine';
import { vi } from 'vitest';

export const engine = {
  inspect: vi.fn<(id: string, file: File) => Promise<Inspection>>(),
  processImage: vi.fn<(it: SourceImage, o: ProcessOptions) => Promise<Output>>(),
};

export function resetEngine(): void {
  engine.inspect.mockReset().mockImplementation(async (_id, file) => {
    if (file.name.startsWith('bad')) throw Object.assign(new (await known())('This JPG could not be opened.'));
    const kind = file.name.endsWith('.png') ? 'PNG' : 'JPG';
    return {
      kind,
      w: 400,
      h: 300,
      alpha: kind === 'PNG',
      graphic: false,
      look: [],
      tone: [0, 0, 0],
      note: '',
      thumb: new Blob(['t']),
    };
  });
  engine.processImage.mockReset().mockImplementation(async (it, o) => ({
    blob: new Blob([`${it.id} ${o.format} ${o.quality}`]),
    w: it.w,
    h: it.h,
    q: o.quality,
    note: '',
  }));
}

const known = async () => (await vi.importActual<{ Known: new (m: string) => Error }>('@pixelvolt/image-engine')).Known;

export const files = (...names: string[]): File[] =>
  names.map((name) => new File([name.repeat(40)], name, { type: 'image/jpeg' }));
