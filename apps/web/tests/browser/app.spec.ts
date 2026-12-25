import { ALL_TOOLS, appPath, titleOf } from '../../src/app/tools';
import { add, expect, openConverter, problems, ready, setSettings, test } from './base';

test('opens every tool by its address', async ({ page }) => {
  test.slow();
  for (const t of ALL_TOOLS) {
    await page.goto(appPath(t.path));
    await expect(page.getByRole('heading', { level: 1, name: titleOf(t) })).toBeVisible();
    await expect(page).toHaveTitle(`${titleOf(t)} | PixelVolt`);
    if (!t.milestone) continue;
    await expect(page.locator('iframe')).toHaveAttribute('title', titleOf(t));
    const view = page.frameLocator('iframe').locator('#main > .view');
    await expect(view).toBeVisible({ timeout: 20000 });
    await expect.poll(async () => (await view.innerText()).trim().length, { message: t.path }).toBeGreaterThan(20);
    // The menu and top bar around it belong to version 3, so 2.0's stay out of sight
    await expect(page.frameLocator('iframe').locator('#side, #bar').first()).toBeHidden();
  }
});

test('sends workspace and old addresses to the right screen', async ({ page }) => {
  await page.goto('/app/image-studio');
  await expect(page).toHaveURL(/\/app\/image-studio\/convert$/);
  await page.goto('/#/app/3d/mockups');
  await expect(page).toHaveURL(/\/app\/3d\/mockups$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Product Mockups');
  await page.goto('/app/nothing-here');
  await expect(page.getByRole('heading', { name: 'Nothing at this address' })).toBeVisible();
  await page.goto('/nothing-here');
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Create beyond');
});

test('menu, back button and folding', async ({ page }) => {
  await page.goto('/app');
  const menu = page.getByRole('navigation', { name: 'Tools' });
  await expect(menu.getByRole('link', { name: 'Converter' })).toBeHidden();
  await menu.getByRole('button', { name: 'Image Studio' }).click();
  await menu.getByRole('link', { name: 'Converter' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Image Converter');
  await expect(menu.getByRole('link', { name: 'Converter' })).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
  await page.getByRole('button', { name: 'Collapse the menu' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Expand the menu' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Converter' })).toBeVisible();
});

test('search and single keys', async ({ page }) => {
  await page.goto('/app');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('2');
  await expect(page).toHaveURL(/convert$/);
  await page.keyboard.press('Control+k');
  await page.keyboard.type('amazon preset');
  await expect(page.getByRole('option').first()).toContainText('Export presets');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/presets$/);
  await page.keyboard.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.getByLabel('Search shortcuts').fill('2t');
  await expect(page).toHaveURL(/presets$/); // typing never triggers a shortcut
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await page.keyboard.press('Escape');
  await page.keyboard.press(',');
  await page.getByRole('switch', { name: /Single-key shortcuts/ }).click();
  await page.locator('h1').click();
  await page.keyboard.press('1');
  await expect(page).toHaveURL(/settings$/);
});

test('one library for every screen', async ({ page }) => {
  await setSettings(page, { auto: false });
  await page.goto('/app');
  await add(page, 'room.jpg', 'a.webp');
  await expect(page.getByText('2 images,', { exact: false })).toBeVisible();
  await page.keyboard.press('2');
  await page.getByRole('button', { name: 'Use 2 workspace images' }).click();
  await expect(page.getByRole('button', { name: 'Convert 2 images' })).toBeVisible();
  await page.keyboard.press('1');
  await page.getByRole('button', { name: 'Remove room.jpg' }).click();
  await page.keyboard.press('2');
  await expect(page.getByRole('heading', { name: '1 image' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: '2 images' })).toBeVisible();
});

test('settings and presets', async ({ page }) => {
  await page.goto('/app/settings');
  await page.getByText('Teal').click();
  await page.getByRole('combobox', { name: 'Format' }).click();
  await page.getByRole('option', { name: 'WebP' }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Teal' })).toBeChecked();
  await page.goto('/app/automation/presets');
  await page.getByRole('button', { name: 'Edit WhatsApp' }).click();
  await page.getByLabel('Name').fill('WhatsApp status');
  await page.getByRole('button', { name: 'Save preset' }).click();
  await page.getByRole('button', { name: 'Delete Instagram' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Instagram' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('WhatsApp status')).toBeVisible();
  await expect(page.getByText('Instagram', { exact: true })).toBeVisible();
  await page.keyboard.press('2');
  await expect(page.getByRole('radio', { name: 'WebP' })).toBeChecked();
});

test('a second tab says that it is not keeping images', async ({ page, context }) => {
  await page.goto('/app');
  await page.waitForTimeout(500);
  const other = await context.newPage();
  await other.goto('/app');
  await expect(other.getByText(/already open in another tab/)).toBeVisible();
});

for (const theme of ['dark', 'light'] as const)
  test(`accessibility, ${theme}`, async ({ page }) => {
    await setSettings(page, { theme });
    for (const path of ['/app', '/app/settings', '/app/automation/presets', '/app/3d']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForTimeout(300);
      expect(await problems(page), path).toEqual([]);
    }
    await openConverter(page);
    await page.waitForTimeout(300);
    expect(await problems(page), 'empty converter').toEqual([]);
    await add(page, 'room.jpg', 'bad.jpg', 'cutout.png');
    await expect(ready(page, '2 images ready')).toBeVisible();
    await page.getByText('Size and names').click();
    expect(await problems(page), 'converter').toEqual([]);
    await page.getByRole('radio', { name: 'JPG', exact: true }).click();
    expect(await problems(page), 'options changed').toEqual([]);
    await page.getByRole('button', { name: 'Compare' }).first().click();
    await expect(page.getByText(/^Original, /)).toBeVisible();
    await page.waitForTimeout(300);
    expect(await problems(page), 'comparison').toEqual([]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    expect(await problems(page), 'search').toEqual([]);
  });
