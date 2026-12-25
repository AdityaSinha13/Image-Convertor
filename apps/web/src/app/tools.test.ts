import { Circle } from 'lucide-react';
import { expect, it } from 'vitest';
import { change, timeLeft } from '@/lib/text';
import { readHex } from '@/components/fields';
import { rank, type Hit } from './shell/search';
import { ALL_TOOLS, STUDIO_TOOLS, titleOf, toolAt } from './tools';

it('gives every tool its own address, id and key', () => {
  for (const k of ['id', 'path'] as const) expect(new Set(ALL_TOOLS.map((t) => t[k])).size).toBe(ALL_TOOLS.length);
  const keys = ALL_TOOLS.flatMap((t) => t.key ?? []);
  expect(new Set(keys).size).toBe(keys.length);
  expect(STUDIO_TOOLS).toHaveLength(25);
});
it('finds a tool by its address', () => {
  expect(toolAt('/app')?.id).toBe('dashboard');
  expect(toolAt('/app/image-studio/convert/')?.id).toBe('convert');
  expect(toolAt('/app/nothing')).toBeUndefined();
});

const hits: Hit[] = ALL_TOOLS.map((t) => ({
  id: t.id,
  group: 'Tools',
  title: titleOf(t),
  note: '',
  icon: Circle,
  words: `${t.name} ${t.about} ${t.words}`,
  run: () => {},
}));
it.each([
  ['convert a photo to png', 'convert'],
  ['remove background', 'ai-cut'],
  ['make image smaller', 'compress'],
  ['amazon', 'presets'],
  ['gps', 'metadata'],
  ['crop', 'edit'],
])('search: %s', (text, first) => {
  expect(rank(hits, text).map((h) => h.id)).toContain(first);
  expect(
    rank(hits, text)
      .slice(0, 3)
      .map((h) => h.id),
  ).toContain(first);
});
it('search finds nothing for nonsense', () => expect(rank(hits, 'zzqx')).toEqual([]));

it('describes a change in size', () => {
  expect(change(1000, 400)).toBe('60% smaller');
  expect(change(1000, 1001)).toBe('same size');
  expect(change(1000, 1500)).toBe('50% larger');
  expect(change(1000, 8400)).toBe('8.4 times larger');
  expect(change(100000, 100)).toBe('over 99% smaller');
});
it('describes the time left', () => {
  expect(timeLeft(1000)).toBe('A few seconds left');
  expect(timeLeft(42000)).toBe('About 40 seconds left');
  expect(timeLeft(130000)).toBe('About 2 minutes left');
});
it('reads colours the way people type them', () => {
  expect(['#ABC', 'abc', '112233', ' #A1b2C3 ', 'red', '#12'].map(readHex)).toEqual([
    '#aabbcc',
    '#aabbcc',
    '#112233',
    '#a1b2c3',
    null,
    null,
  ]);
});
