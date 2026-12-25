import { ALL_TOOLS, appPath } from '../../src/app/tools';
import { add, expect, openConverter, problems, ready, test } from './base';

test('nothing is wider than the screen', async ({ page }) => {
  for (const path of ['/', ...ALL_TOOLS.map((t) => appPath(t.path))]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const extra = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      return Math.max(0, ...[...document.querySelectorAll('html, main, header')].map((e) => e.scrollWidth - w));
    });
    expect(extra, path).toBe(0);
  }
});

test('converts with a thumb', async ({ page }) => {
  await openConverter(page);
  await add(page, 'room.jpg', 'a.heic');
  await expect(ready(page, '2 images ready')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download all as ZIP' })).toBeInViewport();
  await page.getByRole('radio', { name: 'WebP' }).tap();
  await page.getByRole('button', { name: 'Convert 2 again' }).tap();
  await expect(page.getByText('Options changed')).toHaveCount(0);
  await page.getByRole('button', { name: 'Compare' }).first().tap();
  await expect(page.getByText(/^Original, /)).toBeVisible();
  expect(await problems(page)).toEqual([]);
});

test('menus', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).tap();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Creative Tools' }).tap();
  await expect(page.getByRole('heading', { name: 'All 25 tools' })).toBeInViewport();
  await page.goto('/app');
  await page.getByRole('button', { name: 'Menu' }).tap();
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Settings' }).tap();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await problems(page)).toEqual([]);
});
