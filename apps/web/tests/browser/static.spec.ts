import { add, expect, ready, routes, test } from './base';

/* The copy for plain file hosts, which cannot send unknown addresses to index.html */
const site = 'http://127.0.0.1:4174/';

test('works from a plain file host', async ({ page }) => {
  await page.goto(site);
  await expect(page.locator('#gl')).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
  await expect(page.getByRole('heading', { name: 'Built to stay with you' })).toBeInViewport();
  await page.goto(`${site}#/app/image-studio/convert`);
  await expect(page.getByRole('heading', { name: 'Drop images to convert' })).toBeVisible();
  await add(page, 'room.jpg', 'cutout.png');
  await expect(ready(page, '2 images ready')).toBeVisible();
  await page.getByRole('radio', { name: 'AVIF' }).click();
  await page.getByRole('button', { name: 'Convert 2 again' }).click();
  await expect(page.getByText('Options changed')).toHaveCount(0);
  await expect(ready(page, '2 images ready')).toBeVisible();
  expect((await routes(page)).page).toBe(0);
});
