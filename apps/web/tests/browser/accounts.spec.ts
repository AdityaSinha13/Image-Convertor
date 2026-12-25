/* From the first visit to signing out, as a person does it. Nothing here is replaced: real server, database and emails. */
import type { Page } from '@playwright/test';
import { add, expect, fixture, problems, ready, test } from './base';
import { codeFor, fillRegister, join, letterTo, newEmail, PASSWORD, signIn } from './people';

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
/** The cursor is in the first box by itself. */
async function typeCode(page: Page, code: string) {
  await expect(boxes(page).first()).toBeFocused();
  await page.keyboard.type(code, { delay: 20 });
}
const boxes = (page: Page) => page.getByRole('group', { name: 'Verification code' }).getByRole('textbox');

test('the whole journey: home, register, code, welcome, dashboard, sign out, sign in', async ({ page }) => {
  const email = newEmail();
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Create free account' })).toBeVisible();
  await page.getByRole('link', { name: 'Launch PixelVolt' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(h1(page)).toHaveText('Create your creative identity.');
  await fillRegister(page, email, 'Aditya Krishan');
  await page.getByRole('button', { name: 'Create free account' }).click();

  await expect(h1(page)).toHaveText('Check your inbox.');
  await expect(page.getByRole('button', { name: /send a new code in \d+ s/ })).toBeDisabled();
  await typeCode(page, await codeFor(email));
  await expect(page.getByRole('button', { name: 'Verified' })).toBeVisible();

  await expect(page).toHaveURL(/\/welcome$/);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Good to meet you, Aditya' })).toBeFocused();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Automation' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('Light', { exact: true }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Open my dashboard' }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText(/^Good .+, Aditya$/)).toBeVisible();
  await expect(page.locator('main h2').nth(1)).toHaveText('Automation Lab');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

  await page.getByRole('button', { name: /Your account/ }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText('You are signed out.')).toBeVisible();
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login$/);

  await signIn(page, email);
  await expect(page).toHaveURL(/\/app$/); // no welcome steps a second time
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
});

test('no address of the workspace opens without signing in, and the server refuses it too', async ({
  page,
  request,
}) => {
  for (const path of [
    '/app',
    '/app/image-studio/convert',
    '/app/3d',
    '/app/settings',
    '/app/account/profile',
    '/welcome',
    '/v2/',
  ]) {
    const answer = await request.get(path, { maxRedirects: 0, headers: { accept: 'text/html' } });
    expect(answer.status(), path).toBe(302);
    expect(answer.headers().location, path).toBe(
      path === '/app' ? '/login' : `/login?next=${encodeURIComponent(path)}`,
    );
  }
  expect((await request.get('/v2/js/app.js')).status()).toBe(401);
  // Moving there inside the page, without asking the server for a page
  await page.goto('/');
  await page.getByRole('link', { name: /Explore Image Studio/ }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fimage-studio/);
});

test('the files of the workspace are for members only', async ({ page, browser }) => {
  await join(page.request);
  const files: string[] = [];
  page.on('response', (r) => r.url().includes('/assets/app/') && files.push(r.url()));
  await page.goto('/app/image-studio/convert');
  await expect(h1(page)).toHaveText('Image Converter');
  expect(files.some((f) => /Converter/.test(f))).toBe(true);
  expect(files.some((f) => /AppShell/.test(f))).toBe(true);
  const visitor = await browser.newContext();
  for (const f of files) expect((await visitor.request.get(f)).status(), f).toBe(401);
  await visitor.close();
});

test('returns to the page that was asked for, and signed-in people skip the forms', async ({ page, context }) => {
  const { email } = await join(page.request);
  await context.clearCookies();
  await page.goto('/app/automation/presets');
  await expect(page).toHaveURL(/\/login\?next=/);
  await signIn(page, email);
  await expect(page).toHaveURL(/\/app\/automation\/presets$/);
  for (const path of ['/login', '/register']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/app$/);
  }
  // A link cannot send people to another site after they sign in
  await page.goto('/login?next=https://evil.example/app');
  await expect(page).toHaveURL(/127\.0\.0\.1:4173\/app$/);
  await page.goto('/login?next=//evil.example');
  await expect(page).toHaveURL(/127\.0\.0\.1:4173\/app$/);
});

test('the registration form says what is wrong while it is filled in', async ({ page }) => {
  const { email } = await join(page.request);
  await page.context().clearCookies();
  await page.goto('/register');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByLabel('Full name')).toBeFocused();
  await expect(page.getByText('Enter your full name.')).toBeVisible();
  await expect(page.getByText('Accept the terms and the privacy notice to continue.')).toBeVisible();
  await page.getByLabel('Email address').fill('asha@');
  await expect(page.getByText(/such as name@example.com/)).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('P@ssw0rd2026');
  await expect(page.getByText('This is one of the first passwords an attacker would try.')).toBeVisible();
  await fillRegister(page, email);
  await page.getByLabel('Confirm password').fill('something-else');
  await expect(page.getByText('The two passwords are different.')).toBeVisible();
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Show password' }).first().click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByText(/There is already an account/)).toBeVisible();
  await page.getByRole('link', { name: 'Sign in instead' }).click();
  await expect(h1(page)).toHaveText('Welcome back to your creative universe.');
});

test('the code: wrong, pasted, taken back and refused', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const email = newEmail();
  await page.goto('/register');
  await fillRegister(page, email);
  await page.getByRole('button', { name: 'Create free account' }).click();
  const code = await codeFor(email);
  const wrong = (code[0] === '9' ? '1' : '9') + code.slice(1);
  await expect(boxes(page).first()).toBeFocused();
  await page.keyboard.type(wrong, { delay: 20 });
  await expect(page.getByText('That code is not right. 4 tries left.')).toBeVisible();
  await expect(boxes(page).first()).toHaveValue('');
  await page.keyboard.type('12');
  await page.keyboard.press('Backspace');
  await expect(boxes(page).nth(1)).toHaveValue('');
  await expect(boxes(page).first()).toHaveValue('1');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText('Enter all six digits.')).toBeVisible();
  // Coming back later finds the same place, with the same time left
  await page.reload();
  await expect(page.getByText(/The code works for another 9:/)).toBeVisible();
  await page.evaluate((c) => navigator.clipboard.writeText(`Your code: ${c.slice(0, 3)} ${c.slice(3)}`), code);
  await boxes(page).first().focus();
  await page.keyboard.press('Control+v');
  await expect(page).toHaveURL(/\/welcome$/);
});

test('someone who did not finish is sent to the code when signing in', async ({ page, context }) => {
  const email = newEmail();
  await page.request.post('/api/v1/auth/register', {
    data: { fullName: 'Asha Rao', email, password: PASSWORD, confirmPassword: PASSWORD, acceptTerms: true },
  });
  await context.clearCookies();
  await page.goto('/verify-email');
  await expect(page.getByText('There is no code waiting in this browser.')).toBeVisible();
  await page.goto('/login');
  await signIn(page, email);
  await expect(page).toHaveURL(/\/verify-email$/);
  await typeCode(page, await codeFor(email));
  await expect(page).toHaveURL(/\/welcome$/);
  await page.getByRole('button', { name: 'Skip all' }).click();
  await expect(h1(page)).toHaveText('Dashboard');
});

test('says so when the email could not be sent', async ({ page }) => {
  await page.goto('/register');
  await fillRegister(page, `asha-${Date.now()}@refused.test`); // the test inbox refuses these
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByRole('alert')).toContainText('the email could not be sent');
  await page.getByRole('button', { name: 'send a new code' }).click();
  await expect(page.getByRole('alert')).toContainText('the email could not be sent');
  await expect(page.getByRole('link', { name: 'Start again' })).toBeVisible();
});

test('a forgotten password', async ({ page, context }) => {
  const { email } = await join(page.request);
  await context.clearCookies();
  await page.goto('/login');
  await signIn(page, email, 'not-my-password');
  await expect(page.getByRole('alert')).toHaveText('That email and password do not match.');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send me a link' }).click();
  await expect(page.getByText(/a link is on its way/)).toBeVisible();
  const link = /http\S+token=\S+/.exec(await letterTo(email, /Reset/))![0];
  await page.goto(link);
  await expect(page).toHaveURL(/\/reset-password$/); // the token is gone from the address
  await page.getByLabel('New password', { exact: true }).fill('amber-Harbour-77');
  await page.getByLabel('Confirm new password').fill('amber-Harbour-77');
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByText(/Your password was changed/)).toBeVisible();
  await signIn(page, email, 'amber-Harbour-77');
  await expect(h1(page)).toHaveText('Dashboard');
  await context.clearCookies();
  await page.goto('/');
  await page.goto(link);
  await expect(page.getByText('This link has expired or was already used.')).toBeVisible();
});

test('a visitor’s picture is not opened before there is an account, and then it is', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => r.method() !== 'GET' && sent.push(`${r.method()} ${new URL(r.url()).pathname}`));
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Create free account' })).toBeVisible();
  await add(page, 'room.jpg');
  await expect(page.getByRole('dialog')).toContainText('room.jpg has not been opened or sent anywhere');
  await expect(page.locator('img[src^=blob]')).toHaveCount(0);
  expect(sent).toEqual([]);
  await page.getByRole('dialog').getByRole('link', { name: 'Create free account' }).click();
  const email = newEmail();
  await fillRegister(page, email);
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(h1(page)).toHaveText('Check your inbox.');
  await typeCode(page, await codeFor(email));
  await expect(page).toHaveURL(/\/welcome$/);
  await page.getByRole('button', { name: 'Skip all' }).click();
  await expect(page.getByText('1 image,', { exact: false })).toBeVisible();
  await expect(page.getByText('room.jpg').first()).toBeVisible();
});

test('the demos on the home page work, but saving and own pictures ask for an account', async ({ page }) => {
  await page.goto('/');
  await page.locator('#showcase').scrollIntoViewIfNeeded();
  await expect(page.locator('.bench canvas').first()).toBeVisible();
  for (const name of ['Use my picture', 'Save it']) {
    await page.locator('.bench').getByRole('button', { name }).click();
    await expect(page.getByRole('dialog', { name: 'Create a free account to do that' })).toBeVisible();
    await page.keyboard.press('Escape');
  }
});

test('two people on one computer never see each other’s images, presets or 2.0 projects', async ({ page, context }) => {
  const asha = await join(page.request, newEmail(), 'Asha Rao');
  await page.goto('/app/image-studio/convert');
  await add(page, 'room.jpg');
  await expect(ready(page, '1 image ready')).toBeVisible();
  await page.waitForTimeout(1200); // the workspace is saved a moment after a change
  await page.goto('/app/automation/presets');
  await page.getByRole('button', { name: 'Edit WhatsApp' }).click();
  await page.getByLabel('Name').fill('Only for Asha');
  await page.getByRole('button', { name: 'Save preset' }).click();
  await page.goto('/v2/');
  await page.evaluate(async () => {
    localStorage.setItem('note', 'from Asha');
    await new Promise((ok, no) => {
      const r = indexedDB.open('private-test', 1);
      r.onsuccess = ok;
      r.onerror = no;
    });
  });
  await page.goto('/app');
  await expect(page.getByText('room.jpg')).toBeVisible();
  await page.getByRole('button', { name: /Your account/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/);

  await join(page.request, newEmail(), 'Bilal Khan');
  await page.goto('/app');
  await expect(page.getByText(/Bilal$/)).toBeVisible();
  await expect(page.getByText('room.jpg')).toHaveCount(0);
  await page.goto('/app/automation/presets');
  await expect(page.getByText('WhatsApp', { exact: true })).toBeVisible();
  await expect(page.getByText('Only for Asha')).toHaveCount(0);
  await page.goto('/v2/');
  const seen = await page.evaluate(async () => [
    localStorage.getItem('note'),
    (await indexedDB.databases()).map((d) => d.name),
  ]);
  expect(seen[0]).toBeNull();
  expect(seen[1]).not.toContain('private-test');

  // Nothing of hers was lost
  await context.clearCookies();
  await page.goto('/login');
  await signIn(page, asha.email);
  await expect(page.getByText('room.jpg')).toBeVisible();
  await page.goto('/app/automation/presets');
  await expect(page.getByText('Only for Asha')).toBeVisible();
});

test('signing out in one tab, or on another device, closes the others', async ({ page, context, browser }) => {
  const { email } = await join(page.request);
  await page.goto('/app');
  const second = await context.newPage();
  await second.goto('/app/settings');
  await expect(h1(second)).toHaveText('Settings');
  await second.getByRole('button', { name: /Your account/ }).click();
  await second.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/);

  await signIn(page, email);
  await expect(h1(page)).toHaveText('Dashboard');
  const phone = await browser.newContext({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Version/19 Safari/604.1',
  });
  const there = await phone.newPage();
  await there.goto('/login');
  await signIn(there, email);
  await expect(h1(there)).toHaveText('Dashboard');
  await page.goto('/app/account/sessions');
  await expect(page.getByText('This device', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out Safari on iPhone' }).click();
  await expect(page.getByText('Safari on iPhone')).toHaveCount(0);
  // The next thing the phone asks the server for shows it
  await there.getByRole('button', { name: /Your account/ }).click();
  await there.getByRole('link', { name: 'Devices' }).click();
  await expect(there).toHaveURL(/\/login\?.*ended=1/);
  await expect(there.getByText(/Your session has ended/)).toBeVisible();
  // Signing in again carries on with the page that was asked for
  await signIn(there, email);
  await expect(there.getByText('This device', { exact: true })).toBeVisible();
  await phone.close();
});

test('profile: name, picture and password', async ({ page, browser }) => {
  const { email } = await join(page.request);
  await page.goto('/app/account/profile');
  await page.getByLabel('Full name').fill('Asha R. Rao');
  await page.getByRole('button', { name: 'Save name' }).click();
  await page.getByTestId('avatar').setInputFiles(fixture('room.jpg'));
  await expect(page.getByRole('button', { name: 'Change picture' })).toBeVisible();
  const picture = page.locator('header img[src*=avatar]');
  await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(256);
  await page.reload();
  await expect(page.getByLabel('Full name')).toHaveValue('Asha R. Rao');
  await expect(picture).toBeVisible();
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(picture).toHaveCount(0);

  await page.getByRole('link', { name: 'Security' }).click();
  await page.getByLabel('Current password').fill('wrong');
  await page.getByLabel('New password', { exact: true }).fill('amber-Harbour-77');
  await page.getByLabel('Confirm new password').fill('amber-Harbour-77');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('That is not your current password.')).toBeVisible();
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText(/Your password was changed/).first()).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await other.goto('/login');
  await signIn(other, email, 'amber-Harbour-77');
  await expect(h1(other)).toHaveText('Dashboard');
  await other.context().close();
});

test('losing the connection does not sign anyone out', async ({ page }) => {
  await join(page.request);
  await page.goto('/app/image-studio/convert');
  await page.route('**/api/v1/**', (r) => r.abort());
  await page.evaluate(() => dispatchEvent(new Event('focus')));
  await add(page, 'room.jpg');
  await expect(ready(page, '1 image ready')).toBeVisible();
  // The browser reports each failed request. They were meant to fail.
  await page.unroute('**/api/v1/**');
});

test('says so when the server is away, and carries on when it is back', async ({ page }) => {
  await join(page.request);
  await page.route('**/api/v1/auth/session', (r) => r.fulfill({ status: 200, body: '<html>starting</html>' }));
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'PixelVolt cannot be reached' })).toBeVisible();
  await page.unroute('**/api/v1/auth/session');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(h1(page)).toHaveText('Dashboard');
});

test('the tools and version 2.0 itself work behind the sign-in', async ({ page }) => {
  await join(page.request);
  await page.goto('/app/3d');
  await expect(page.frameLocator('iframe').locator('canvas:visible').first()).toBeVisible({ timeout: 20000 });
  // Its converter opens the hardest file and saves the hardest format
  await page.goto('/v2/#/app/image-studio/convert');
  await expect(page.locator('#side')).toBeVisible();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles([fixture('a.heic'), fixture('room.jpg')]);
  await expect(page.getByText(/2 images ready/).first()).toBeVisible({ timeout: 20000 });
  // It leaves no offline copy behind that would open without signing in
  await page.goto('/');
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
});

test('the public pages, and less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [path, name] of [
    ['/terms', 'Terms'],
    ['/privacy', 'Privacy Policy'],
  ]) {
    await page.goto(path);
    await expect(h1(page)).toHaveText(name);
    expect(await problems(page), path).toEqual([]);
  }
});

test('accessibility and small screens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const check = async (name: string) => {
    await page.waitForTimeout(400);
    expect(await problems(page), name).toEqual([]);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra, `${name} is too wide`).toBe(0);
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await check('login');
  await page.goto('/forgot-password');
  await check('forgot');
  await page.goto('/reset-password#token=' + 'a'.repeat(43));
  await expect(page.getByText(/expired/)).toBeVisible();
  await check('reset');
  await page.goto('/register');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await check('register');
  const email = newEmail();
  await fillRegister(page, email);
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(boxes(page)).toHaveCount(6);
  await check('code');
  await typeCode(page, await codeFor(email));
  await expect(page).toHaveURL(/\/welcome$/);
  for (const step of [1, 2, 3, 4]) {
    await check(`welcome ${step}`);
    await page.getByRole('button', { name: /Continue|Not now/ }).click();
  }
  await page.getByRole('button', { name: 'Open my dashboard' }).click();
  await expect(h1(page)).toHaveText('Dashboard');
  await page.getByRole('button', { name: /Your account/ }).click();
  await check('menu');
  for (const name of ['profile', 'security', 'sessions', 'preferences']) {
    await page.goto(`/app/account/${name}`);
    await expect(h1(page)).toBeVisible();
    await check(name);
  }
});

test('a tool opens after signing in again when the session had ended', async ({ page, context }) => {
  const email = newEmail();
  await join(page.request, email);
  await page.goto('/app/settings');
  await expect(h1(page)).toHaveText('Settings');
  await context.clearCookies();
  await page.keyboard.press('3');
  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fimage-studio%2Fedit/, { timeout: 20000 });
  await signIn(page, email);
  await expect(h1(page)).toHaveText('Photo Editor');
  await expect(page.frameLocator('iframe').getByText('Drop an image to edit')).toBeVisible({ timeout: 20000 });
});
