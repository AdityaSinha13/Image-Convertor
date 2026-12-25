import { add, bytes, expect, kindOf, problems, setSettings, test } from './base';
import type { Page } from '@playwright/test';

/* Tools that run on the 2.0 engine, inside version 3 */
const tool = (page: Page) => page.frameLocator('iframe');
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const names = (page: Page) => page.locator('#main li p[title]');
const saved = 1500; // both sides save a moment after a change

test('images, edits and removals are shared with the tools, both ways', async ({ page }) => {
  await setSettings(page, { auto: false });
  await page.goto('/app');
  await add(page, 'room.jpg', 'a.webp');
  await expect(page.getByText('2 images,', { exact: false })).toBeVisible();
  await page.waitForTimeout(saved);
  await page.goto('/app/image-studio/edit');
  await expect(tool(page).getByRole('button', { name: 'Hold to see original' })).toBeVisible({ timeout: 20000 });
  const before = (await tool(page).locator('.view').innerText()).match(/(\d+) × (\d+)/)!;
  await tool(page).getByRole('button', { name: 'Rotate right' }).click();
  await expect(tool(page).getByText(`${before[2]} × ${before[1]}`)).toBeVisible();

  // The edit goes along to the converter of version 3
  await tool(page).getByRole('button', { name: 'Send to Converter' }).click();
  await expect(page).toHaveURL(/image-studio\/convert$/);
  await page.getByRole('button', { name: 'Convert 1 image' }).click();
  await expect(page.getByText(new RegExp(`${before[2]} × ${before[1]}, \\d`)).last()).toBeVisible();
  await page.goBack();
  await expect(h1(page)).toHaveText('Photo Editor');

  // The button at the top gives images to the open tool, and the tool's own picker gives them to the app
  await add(page, 'cutout.png');
  await page.keyboard.press('8');
  await expect(h1(page)).toHaveText('Batch workspace');
  await expect(tool(page).locator('.wgrid').getByText('cutout.png')).toBeVisible();
  await tool(page).getByRole('button', { name: 'Remove', exact: true }).last().click();
  await expect(tool(page).locator('.wgrid').getByText('cutout.png')).toHaveCount(0);
  await page.keyboard.press('1');
  await expect(names(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove a.webp' }).click();
  await page.waitForTimeout(saved);

  // Nothing that was removed comes back
  await page.reload();
  await expect(names(page)).toHaveText(['room.jpg']);
  await page.keyboard.press('8');
  await expect(tool(page).getByText('room.jpg')).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(saved);
  await expect(tool(page).getByText(/a\.webp|cutout\.png/)).toHaveCount(0);
  await page.keyboard.press('1');
  await expect(names(page)).toHaveText(['room.jpg']);
});

test('a tool saves a finished file', async ({ page }) => {
  await page.goto('/app/image-studio/compress');
  await expect(tool(page).getByText('Drop images to compress')).toBeVisible({ timeout: 20000 });
  await add(page, 'room.jpg');
  await tool(page)
    .getByRole('button', { name: /^Compress/ })
    .first()
    .click();
  const download = page.waitForEvent('download');
  await tool(page)
    .getByRole('button', { name: /^Download/ })
    .last()
    .click();
  expect(kindOf(await bytes(await download))).toBe('JPG');
});

test('AI background removal runs on this computer', async ({ page }) => {
  await page.goto('/app/ai/background');
  await expect(tool(page).locator('.view')).toBeVisible({ timeout: 20000 });
  await add(page, 'room.jpg');
  await tool(page).getByRole('button', { name: 'Remove background' }).click();
  await expect(tool(page).getByRole('button', { name: 'Download' })).toBeEnabled({ timeout: 50000 });
});

test('designs are kept', async ({ page }) => {
  await page.goto('/app/creative/design');
  await tool(page).getByRole('button', { name: 'Add', exact: true }).click({ timeout: 20000 });
  await tool(page).getByRole('button', { name: 'Heading' }).first().click();
  await page.waitForTimeout(3000);
  await page.goto('/app/projects');
  await expect(tool(page).getByText('Untitled design').first()).toBeVisible({ timeout: 20000 });
});

test('search, keys, theme and messages reach across', async ({ page }) => {
  await page.goto('/app/image-studio/resize');
  const body = tool(page).locator('body');
  await expect(tool(page).locator('.view')).toBeVisible({ timeout: 20000 });
  await body.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await expect(tool(page).locator('html')).toHaveAttribute('data-mode', 'light');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(tool(page).locator('html')).toHaveAttribute('data-mode', 'dark');
  await body.press('Control+k');
  await page.keyboard.type('colour lab');
  await page.keyboard.press('Enter');
  await expect(h1(page)).toHaveText('Colour Lab');
  await tool(page).getByRole('button', { name: 'Save palette' }).click();
  await tool(page).getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^Notifications, \d+ new/ })).toBeVisible();
  await body.press('2');
  await expect(h1(page)).toHaveText('Image Converter');
  await page.goBack();
  await expect(h1(page)).toHaveText('Colour Lab');
  await expect(tool(page).locator('.v-colourlab')).toBeVisible();
});

for (const theme of ['dark', 'light'] as const)
  test(`accessibility of the tools, ${theme}`, async ({ page }) => {
    await setSettings(page, { theme });
    await page.goto('/app');
    await add(page, 'room.jpg');
    for (const path of [
      'image-studio/edit',
      'image-studio/compress',
      'creative/design',
      'automation/workflows',
      'projects/storage',
    ]) {
      await page.goto(`/app/${path}`);
      await expect(tool(page).locator('.view')).toBeVisible({ timeout: 20000 });
      await page.waitForTimeout(600);
      expect(await problems(page), path).toEqual([]);
    }
  });
