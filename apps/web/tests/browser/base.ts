import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Download, type Page } from '@playwright/test';
import { DEFAULTS } from '../../src/stores/settings';

export { expect };
export const fixture = (name: string): string => join(import.meta.dirname, 'fixtures', name);

/** Every test fails if the page throws, or asks any other computer for anything. */
export const test = base.extend<{ watched: void; settled: void }>({
  // The tests share one account, so each of them starts with fresh settings
  settled: [
    async ({ page }, use) => {
      await setSettings(page, {});
      await use();
    },
    { auto: true },
  ],
  watched: [
    async ({ page, baseURL }, use) => {
      const wrong: string[] = [];
      page.on('pageerror', (e) => wrong.push(`error: ${e.message}`));
      page.on('console', (m) => {
        // The browser notes every refusal, such as a wrong password, and requests a test cuts off. Those are not faults.
        const refusal =
          /status of 4\d\d|net::ERR_FAILED/.test(m.text()) &&
          /\/api\/v1\/|\/v2\/$/.test(m.location().url.split('#')[0]);
        if (m.type() === 'error' && !refusal) wrong.push(`console: ${m.text()}`);
      });
      page.on('request', (r) => {
        const url = r.url();
        if (!/^(blob|data):/.test(url) && !url.startsWith(baseURL!) && !url.startsWith('http://127.0.0.1:4174'))
          wrong.push(`outside request: ${url}`);
      });
      await use();
      expect(wrong).toEqual([]);
    },
    { auto: true },
  ],
});

export const add = (page: Page, ...names: string[]) =>
  page.getByTestId('file').setInputFiles(names.map((n) => fixture(n)));

export async function openConverter(page: Page, settings?: object): Promise<void> {
  if (settings) await setSettings(page, settings);
  await page.goto('/app/image-studio/convert');
  await expect(page.getByRole('heading', { level: 1, name: 'Image Converter' })).toBeVisible();
}
/** The result under the options, not the copy of it that is read out. */
export const ready = (page: Page, text: string) => page.getByRole('complementary', { name: 'Options' }).getByText(text);

/** Gives the signed-in person these settings, and the defaults for the rest. Does nothing for a visitor. */
export async function setSettings(page: Page, settings: object): Promise<void> {
  const { user, csrf } = await (await page.request.get('/api/v1/auth/session')).json();
  if (!user) return;
  const { rail: _rail, keep: _keep, lanes: _lanes, ...shared } = DEFAULTS;
  const { lanes, ...mine } = settings as { lanes?: number };
  // How many images run at once belongs to the device
  if (lanes) await page.addInitScript((n) => localStorage.setItem('pixelvolt-3', JSON.stringify({ lanes: n })), lanes);
  const r = await page.request.patch('/api/v1/users/me/settings', {
    headers: { 'x-csrf-token': csrf },
    data: { ...shared, ...mine },
  });
  expect(r.ok()).toBe(true);
}

/** How many images each route handled. The page route is slower and only for files that workers cannot open. */
export const routes = (page: Page) =>
  page.evaluate(() => ({
    worker: performance.getEntriesByName('pixelvolt:worker').length,
    page: performance.getEntriesByName('pixelvolt:page').length,
  }));

export const bytes = async (d: Download): Promise<Buffer> => readFileSync(await d.path());

/** Reads a ZIP that stores its files as they are. */
export function unzip(b: Buffer): Record<string, Buffer> {
  const out: Record<string, Buffer> = {};
  let at = b.readUInt32LE(b.length - 6);
  for (let i = b.readUInt16LE(b.length - 12); i--;) {
    const size = b.readUInt32LE(at + 24);
    const n = b.readUInt16LE(at + 28);
    const from = b.readUInt32LE(at + 42) + 30 + n;
    out[b.toString('utf8', at + 46, at + 46 + n)] = b.subarray(from, from + size);
    at += 46 + n;
  }
  return out;
}

export function kindOf(b: Buffer): string {
  const s = b.toString('latin1', 0, 16);
  if (s.startsWith('\x89PNG')) return 'PNG';
  if (s.startsWith('\xff\xd8\xff')) return 'JPG';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'WebP';
  if (s.slice(4, 12) === 'ftypavif') return 'AVIF';
  if (s.startsWith('II*') || s.startsWith('MM\0*')) return 'TIFF';
  if (s.startsWith('GIF8')) return 'GIF';
  return s.startsWith('BM') ? 'BMP' : 'unknown';
}

/** What an automatic accessibility check finds. It cannot find everything. */
export const problems = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
};
