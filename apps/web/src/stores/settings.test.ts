import { expect, it } from 'vitest';
import { applyLook, DEFAULTS, readSettings } from './settings';

it('uses the defaults when there is nothing, or nonsense', () => {
  for (const raw of [null, 5, 'x', [], {}]) expect(readSettings(raw)).toEqual(DEFAULTS);
});
it('keeps good values and drops bad ones', () => {
  const s = readSettings({
    quality: 50,
    format: 7,
    theme: 'pink',
    accent: 'nope',
    presets: [{ id: 'a' }, null],
    extra: 1,
  });
  expect(s).toMatchObject({ quality: 50, format: 'png', theme: 'dark', accent: 'volt', presets: [] });
  expect(s).not.toHaveProperty('extra');
});
it('understands the settings of version 2.0', () => {
  const old = { theme: 'light', accent: 'teal', quality: 70, performance: { lanes: '3', gpu: 'auto' }, view: 'grid' };
  expect(readSettings(old)).toMatchObject({ theme: 'light', accent: 'teal', quality: 70, lanes: 3 });
});
it('puts the theme and accent on the page', () => {
  const root = document.documentElement;
  applyLook({ theme: 'light', accent: 'teal' });
  expect(root.dataset.mode).toBe('light');
  expect(root.style.getPropertyValue('--ad')).toBe('#0e7a6f');
  applyLook({ theme: 'system', accent: 'volt' });
  expect(root.dataset.mode).toBeUndefined();
});
