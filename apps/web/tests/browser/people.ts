import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const PASSWORD = 'violet-Lantern-42';
let n = 0;
export const newEmail = () => `person${++n}-${Math.random().toString(36).slice(2, 9)}@example.com`;

interface Letter {
  to: string[];
  subject: string;
  text: string;
}
export async function letterTo(email: string, subject: RegExp): Promise<string> {
  const find = async () => {
    const all = (await (await fetch('http://127.0.0.1:8026/api/letters')).json()) as Letter[];
    return all.find((l) => l.to.includes(email) && subject.test(l.subject))?.text ?? '';
  };
  await expect.poll(find, { timeout: 8000 }).not.toBe('');
  return find();
}
export const codeFor = async (email: string) => /is (\d{6})/.exec(await letterTo(email, /verification code/))![1];

/** Makes an account through the server, so a test can start signed in. The cookie lands in the browser. */
export async function join(request: APIRequestContext, email = newEmail(), fullName = 'Asha Rao', onboard = true) {
  const send = async (path: string, data: object, headers = {}) => {
    const r = await request.post(`/api/v1${path}`, { data, headers });
    expect(r.ok(), `${path} ${r.status()}`).toBe(true);
    return r.json();
  };
  await send('/auth/register', { fullName, email, password: PASSWORD, confirmPassword: PASSWORD, acceptTerms: true });
  const { csrf } = await send('/auth/verify-email', { code: await codeFor(email) });
  if (onboard) await send('/users/me/onboarding', { interests: [] }, { 'x-csrf-token': csrf });
  return { email, csrf };
}

export async function fillRegister(page: Page, email: string, fullName = 'Asha Rao') {
  await page.getByLabel('Full name').fill(fullName);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('checkbox').check();
}
export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
