import { add, bytes, expect, kindOf, problems, setSettings, test } from './base';

test('brings no tool, codec or 3D engine with it', async ({ page }) => {
  const loaded: string[] = [];
  page.on('response', (r) => loaded.push(r.url().replace(/.*\//, '')));
  await page.goto('/');
  await page.waitForTimeout(2500);
  expect(loaded.filter((n) => /\.wasm|worker|heic|three|onnx|AppShell|Converter|Dashboard|knot/.test(n))).toEqual([]);
  await expect(page.locator('#gl')).toHaveCount(1);
});

test('the six workspaces open, and links lead into the app', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'AI Studio' }).click();
  const ai = page.getByRole('button', { name: 'AI Lab' });
  await expect(ai).toHaveAttribute('aria-expanded', 'true');
  await expect(ai).toBeInViewport();
  await expect(page).toHaveURL(/#studio-ai$/);
  await page.getByRole('button', { name: 'Automation Lab' }).click();
  await page.getByRole('button', { name: 'Backdrop' }).click();
  await expect(page.locator('.chainpic img')).toHaveCount(1);
  await expect(page.locator('.chainpic img')).toHaveAttribute('src', /flow-3/);
  await page.getByRole('link', { name: 'Explore Automation Lab' }).click();
  await expect(page).toHaveURL(/automation\/workflows$/);
  // Going back returns to the same place, not to the top
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Image Studio' })).toBeInViewport();
  await expect(page.getByRole('heading', { level: 1 })).not.toBeInViewport();
});

test('an address with a part of the page opens there', async ({ page }) => {
  await page.goto('/#studio-3d');
  await expect(page.getByRole('button', { name: '3D Studio' })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: '3D Studio' })).toBeInViewport();
});

test('flies into the app, and the home page rests while it is away', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1500);
  await page.getByRole('link', { name: 'Launch PixelVolt' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
  await expect(page.locator('#gl')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/home/);
  await page.goBack();
  await expect(page.locator('#gl')).toHaveCount(1);
  await expect(page.locator('#hmain')).toHaveCSS('opacity', '1');
});

test('live photo editing and compression are real', async ({ page }) => {
  await page.goto('/');
  await page.locator('#showcase').scrollIntoViewIfNeeded();
  const bench = page.locator('.bench');
  const after = bench.locator('canvas').first();
  await expect(after).toBeVisible();
  const colour = () =>
    after.evaluate((c: HTMLCanvasElement) => [...c.getContext('2d')!.getImageData(c.width / 2, 60, 1, 1).data].join());
  const before = await colour();
  await bench.getByRole('slider', { name: 'Exposure' }).focus();
  await page.keyboard.press('End');
  await expect.poll(colour).not.toBe(before);

  await bench.getByRole('tab', { name: 'Compression' }).click();
  const size = bench.locator('.stats b');
  await expect(size).toHaveText(/KB/, { timeout: 20000 });
  const first = await size.textContent();
  await bench.getByRole('radio', { name: 'AVIF' }).click();
  await expect(size).not.toHaveText(first!, { timeout: 20000 });
  const waiting = page.waitForEvent('download');
  await bench.getByRole('button', { name: 'Save it' }).click();
  expect(kindOf(await bytes(await waiting))).toBe('AVIF');

  await bench.getByRole('button', { name: 'Use my picture' }).click();
  await add(page, 'room.jpg');
  await expect(bench.getByText(/Your file: /)).toBeVisible({ timeout: 20000 });
  await bench.getByRole('button', { name: 'Convert many' }).click();
  await expect(page).toHaveURL(/convert$/);
  await expect(page.getByRole('radio', { name: 'AVIF' })).toBeChecked();
  await expect(page.getByText('room.jpg')).toBeVisible();
});

test('the tool filter', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Filter the tools').fill('crop');
  await expect(page.locator('.tgrid li')).toHaveCount(1);
  await page.getByLabel('Filter the tools').fill('zzz');
  await expect(page.getByText('No tool matches that word.')).toBeVisible();
});

test('shows everything at once when less motion is asked for', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const s of ['.hero h1 em', '.lede', '.facts article', '.tgrid li', '.final h2 em'])
    await expect(page.locator(s).first()).toHaveCSS('opacity', '1');
  await expect(page.locator('.uses')).toHaveClass(/swipe/);
  await page.getByRole('link', { name: 'Launch PixelVolt' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
});

test('a browser without WebGL gets a still picture', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply: (f, c, a) => (/webgl/.test(a[0]) ? null : Reflect.apply(f, c, a)),
    });
  });
  await page.goto('/');
  await expect(page.locator('#home')).toHaveClass(/nogl/);
  await expect(page.locator('#gl')).toHaveCSS('background-image', /crystal/);
});

test('questions in the footer', async ({ page }) => {
  await page.goto('/');
  for (const name of [
    'Privacy',
    'Documentation',
    'Libraries and licences',
    'Version 3.0, in progress',
    'Keyboard shortcuts',
  ]) {
    await page.locator('.foot').getByRole('button', { name }).click();
    await expect(page.getByRole('dialog', { name })).toBeVisible();
    await page.keyboard.press('Escape');
  }
});

for (const theme of ['dark', 'light'] as const)
  test(`accessibility, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await setSettings(page, { theme });
    await page.goto('/');
    await page.locator('#showcase').scrollIntoViewIfNeeded();
    await expect(page.locator('.bench canvas').first()).toBeVisible();
    expect(await problems(page)).toEqual([]);
  });
