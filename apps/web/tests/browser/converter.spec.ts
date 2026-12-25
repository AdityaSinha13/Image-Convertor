import { add, bytes, expect, kindOf, openConverter, ready, routes, setSettings, test, unzip } from './base';

const OPENABLE = ['room.jpg', 'cutout.png', 'a.webp', 'a.avif', 'a.gif', 'a.tif', 'a.heic', 'v.svg', 'rot.jpg'];

test('opens every supported kind and saves them as one ZIP', async ({ page }) => {
  await openConverter(page);
  await add(page, ...OPENABLE);
  await expect(ready(page, `${OPENABLE.length} images ready`)).toBeVisible();
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all as ZIP' }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe('converted-9-images.zip');
  const inside = unzip(await bytes(file));
  expect(Object.keys(inside)).toEqual([
    'room.png',
    'cutout.png',
    'a.png',
    'a (2).png',
    'a (3).png',
    'a (4).png',
    'a (5).png',
    'v.png',
    'rot.png',
  ]);
  for (const b of Object.values(inside)) expect(kindOf(b)).toBe('PNG');
  // A photo taken with the camera turned comes out the right way up
  expect(inside['rot.png'].readUInt32BE(16)).toBeLessThan(inside['rot.png'].readUInt32BE(20));
});

test('writes every format, in workers', async ({ page }) => {
  await openConverter(page);
  await page.getByText('Size and names').click();
  await page.getByRole('combobox', { name: 'Dimensions' }).click();
  await page.getByRole('option', { name: 'Limit the longest side' }).click();
  await page.getByLabel('Longest side (px)').fill('240');
  await page.keyboard.press('Tab');
  await add(page, 'cutout.png', 'room.jpg');
  await expect(ready(page, '2 images ready')).toBeVisible();
  for (const [label, kind] of [
    ['JPG', 'JPG'],
    ['WebP', 'WebP'],
    ['AVIF', 'AVIF'],
    ['TIFF', 'TIFF'],
    ['GIF', 'GIF'],
    ['BMP', 'BMP'],
    ['PNG', 'PNG'],
  ]) {
    await page.getByRole('radio', { name: label, exact: true }).click();
    const again = page.getByRole('button', { name: 'Convert 2 again' });
    // PNG was made first, so going back to it is a finished result and only needs collecting
    await again.click();
    await expect(again).toBeHidden();
    await expect(ready(page, '2 images ready')).toBeVisible();
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download', exact: true }).first().click();
    expect(kindOf(await bytes(await waiting))).toBe(kind);
  }
  const used = await routes(page);
  expect(used.page).toBe(0); // the silent slow route, which 2.0 fell back to when its code was made smaller
  expect(used.worker).toBeGreaterThanOrEqual(2 + 7 * 2 - 2);
});

test('keeps to a size limit', async ({ page }) => {
  await openConverter(page, { format: 'jpg' });
  await page.getByText('Size and names').click();
  await page.getByLabel('Maximum file size (KB)').fill('20');
  await page.keyboard.press('Tab');
  await add(page, 'room.jpg');
  await expect(page.getByText(/Quality lowered to \d+ to fit 20 KB\./)).toBeVisible();
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).last().click();
  const b = await bytes(await waiting);
  expect(b.length).toBeLessThanOrEqual(20 * 1024);
  expect(b.length).toBeGreaterThan(12 * 1024);
});

test('says what is wrong with files it cannot open, and carries on', async ({ page }) => {
  await openConverter(page);
  await add(page, 'bad.jpg', 'empty.jpg', 'a.webp');
  await expect(ready(page, '1 image ready')).toBeVisible();
  await expect(page.getByText('This JPG could not be opened. It may be damaged or incomplete.')).toBeVisible();
  await expect(page.getByText('This file is empty.')).toBeVisible();
  await expect(page.getByText('2 failed', { exact: true })).toBeVisible();
});

test('cleans an SVG that carries scripts and outside links', async ({ page }) => {
  await openConverter(page);
  await add(page, 'evil.svg');
  await expect(page.getByText('Scripts or outside links were removed from this SVG.')).toBeVisible();
  await expect(ready(page, '1 image ready')).toBeVisible();
  // `watched` fails the test if anything was fetched or run
});

test('compares before and after', async ({ page }) => {
  await openConverter(page, { format: 'webp', quality: 20 });
  await add(page, 'room.jpg');
  await expect(ready(page, '1 image ready')).toBeVisible();
  await page.getByRole('button', { name: 'Compare' }).click();
  const dialog = page.getByRole('dialog', { name: 'room.jpg' });
  await expect(dialog.getByText(/^Original, /)).toBeVisible();
  await expect(dialog.locator('canvas')).toHaveCount(2);
  const slider = dialog.getByRole('slider');
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(slider).toHaveValue('0');
  await dialog.getByRole('radio', { name: '100%' }).click();
  expect(
    await dialog
      .locator('canvas')
      .first()
      .evaluate((c) => c.getBoundingClientRect().width),
  ).toBe(900);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('pauses, resumes, puts one first and cancels a large batch', async ({ page }) => {
  await openConverter(page, { format: 'avif', auto: false, lanes: 1 });
  // Forty different photos, made in the page
  await page.evaluate(async () => {
    const files: File[] = [];
    for (let i = 0; i < 40; i++) {
      const c = new OffscreenCanvas(700, 500);
      const x = c.getContext('2d')!;
      for (let k = 0; k < 60; k++) {
        x.fillStyle = `hsl(${(i * 37 + k * 11) % 360} 70% ${30 + (k % 40)}%)`;
        x.fillRect((k * 97 + i * 13) % 700, (k * 61) % 500, 90, 70);
      }
      files.push(new File([await c.convertToBlob({ type: 'image/jpeg' })], `p${i}.jpg`));
    }
    const data = new DataTransfer();
    files.forEach((f) => data.items.add(f));
    dispatchEvent(new DragEvent('drop', { dataTransfer: data }));
  });
  await page.getByRole('button', { name: 'Convert 40 images' }).click();
  await expect(page.getByText(/Converting \d+ of 40/)).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Paused')).toBeVisible();
  await expect(page.locator('li[data-state=work]')).toHaveCount(0);
  const before = await page.locator('li[data-state=done]').count();
  await page.waitForTimeout(700);
  expect(await page.locator('li[data-state=done]').count()).toBe(before);
  expect(before).toBeLessThan(40);

  const last = page.locator('li', { hasText: 'p39.jpg' });
  await last.getByRole('button', { name: 'Do this one next' }).click();
  await expect(page.locator('ul[aria-label=Images] > li').first()).toContainText('p39.jpg');
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(last).toHaveAttribute('data-state', 'done');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('li[data-state=stopped]').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Convert \d+ images$/ })).toBeVisible();
});

test('still has everything after the page is reloaded', async ({ page }) => {
  await openConverter(page, { format: 'webp', quality: 71 });
  await add(page, 'room.jpg', 'cutout.png');
  await expect(ready(page, '2 images ready')).toBeVisible();
  const name = page.getByLabel('Output name for room.jpg');
  await name.fill('armchair');
  await name.press('Enter');
  const read = async () => {
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download all as ZIP' }).click();
    return unzip(await bytes(await waiting));
  };
  const before = await read();
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(ready(page, '2 images ready')).toBeVisible();
  expect(await read()).toEqual(before);
  expect(Object.keys(before)).toEqual(['armchair.webp', 'cutout.webp']);
  expect(await routes(page)).toEqual({ worker: 0, page: 0 }); // nothing was made again

  // The originals are back too, not only the finished files
  await page.getByRole('radio', { name: 'JPG', exact: true }).click();
  await page.getByRole('button', { name: 'Convert 2 again' }).click();
  await expect(ready(page, '2 images ready')).toBeVisible();
  expect(Object.values(await read()).map(kindOf)).toEqual(['JPG', 'JPG']);
});

test('leaves the 2.0 database and settings exactly as they were', async ({ page }) => {
  await page.goto('/app/settings');
  await page.evaluate(async () => {
    localStorage.setItem('pixelvolt', JSON.stringify({ theme: 'light', quality: 55 }));
    localStorage.removeItem('pixelvolt-3');
    await new Promise<void>((ok, no) => {
      const r = indexedDB.open('pixelvolt', 10);
      r.onupgradeneeded = () =>
        r.result.createObjectStore('projects', { keyPath: 'id' }).put({ id: 'p1', name: 'Poster' });
      r.onsuccess = () => (r.result.close(), ok());
      r.onerror = () => no(r.error);
    });
  });
  await openConverter(page);
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe('light'); // read once, as a start
  await add(page, 'a.webp');
  await expect(ready(page, '1 image ready')).toBeVisible();
  await page.waitForTimeout(1000);
  const old = await page.evaluate(
    () =>
      new Promise((ok) => {
        const r = indexedDB.open('pixelvolt');
        r.onsuccess = () => {
          const { version, objectStoreNames } = r.result;
          const q = r.result.transaction('projects').objectStore('projects').getAll();
          q.onsuccess = () =>
            ok({ version, stores: [...objectStoreNames], rows: q.result, settings: localStorage.getItem('pixelvolt') });
        };
      }),
  );
  expect(old).toEqual({
    version: 10,
    stores: ['projects'],
    rows: [{ id: 'p1', name: 'Poster' }],
    settings: '{"theme":"light","quality":55}',
  });
});

test('works without worker canvases, on the page', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'OffscreenCanvas'));
  await openConverter(page);
  await add(page, 'room.jpg', 'a.webp');
  await expect(ready(page, '2 images ready')).toBeVisible();
  expect((await routes(page)).worker).toBe(0);
});

test('takes a pasted image, and separate files when asked', async ({ page }) => {
  await setSettings(page, { saveAs: 'files', auto: false });
  await openConverter(page);
  await add(page, 'a.webp');
  await page.evaluate(async () => {
    const c = new OffscreenCanvas(20, 20);
    c.getContext('2d')!.fillRect(0, 0, 9, 9);
    const data = new DataTransfer();
    data.items.add(new File([await c.convertToBlob()], 'pasted.png'));
    dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }));
  });
  await page.getByRole('button', { name: 'Convert 2 images' }).click();
  const names: string[] = [];
  page.on('download', (d) => names.push(d.suggestedFilename()));
  await page.getByRole('button', { name: 'Download 2 files' }).click();
  await expect.poll(() => names).toEqual(['a.png', 'pasted.png']);
});
