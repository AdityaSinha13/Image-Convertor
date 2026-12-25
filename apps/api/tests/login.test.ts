import { describe, expect, it } from 'vitest';
import { SessionModel } from '../src/models/Session';
import { PasswordResetModel } from '../src/models/PasswordReset';
import { UserModel } from '../src/models/User';
import { Browser, codeFor, form, letters, member, newEmail, PASSWORD, signIn, waitForLetter } from './people';

const cookie = (headers: Record<string, unknown>, name = 'pv_session') =>
  ((headers['set-cookie'] as string[] | undefined) ?? []).find((c) => c.startsWith(`${name}=`)) ?? '';

describe('signing in', () => {
  it('works with the right password, in any capitals of the address', async () => {
    const { email } = await member();
    const { status, body, headers, b } = await signIn(email.toUpperCase());
    expect(status).toBe(200);
    expect(body.user).toMatchObject({ email, status: 'active' });
    expect(body.user).not.toHaveProperty('passwordHash');
    expect(cookie(headers)).toMatch(/HttpOnly; SameSite=Lax$/);
    expect(await b.me()).toMatchObject({ email });
    const token = cookie(headers).split(/[=;]/)[1];
    expect(await SessionModel.countDocuments({ tokenHash: token })).toBe(0); // only its hash is stored
  });
  it('gives the same answer for a wrong password and an unknown address', async () => {
    const { email } = await member();
    const a = await signIn(email, 'not-the-password');
    const c = await signIn(newEmail(), 'not-the-password');
    expect(a.status).toBe(401);
    expect(a.body).toEqual(c.body);
    expect(cookie(a.headers)).toBe('');
  });
  it('sends someone who is not verified to the code, and nowhere else', async () => {
    const email = newEmail();
    await new Browser().post('/auth/register', form(email));
    const { status, body, b } = await signIn(email);
    expect(status).toBe(403);
    expect(body.error!.code).toBe('EMAIL_UNVERIFIED');
    expect(body.pending).toMatchObject({ resendIn: expect.any(Number) });
    expect((await b.get('/users/me/sessions')).status).toBe(401);
    expect((await b.post('/auth/verify-email', { code: await codeFor(email) })).status).toBe(200);
  });
  it('keeps a suspended account out, also where it is already signed in', async () => {
    const { b, email } = await member();
    await UserModel.updateOne({ normalizedEmail: email }, { accountStatus: 'suspended' });
    expect(await b.me()).toBeNull();
    expect((await b.get('/users/me/sessions')).status).toBe(401);
    expect(await signIn(email)).toMatchObject({ status: 403, body: { error: { code: 'ACCOUNT_SUSPENDED' } } });
    // Without the password, nobody learns that it is suspended
    expect((await signIn(email, 'not-the-password')).body.error!.code).toBe('WRONG_CREDENTIALS');
  });
  it('treats a deleted account as if there were none', async () => {
    const { email } = await member();
    await UserModel.updateOne({ normalizedEmail: email }, { accountStatus: 'deleted' });
    expect((await signIn(email)).body.error!.code).toBe('WRONG_CREDENTIALS');
  });
  it('remembers for 30 days only when asked', async () => {
    const { email } = await member();
    expect(cookie((await signIn(email, PASSWORD, true)).headers)).toMatch(/Max-Age=2(591|592)\d{3}/);
    expect(cookie((await signIn(email)).headers)).not.toMatch(/Max-Age|Expires/);
  });
});

describe('sessions', () => {
  it('end when their time is over', async () => {
    const { b, user } = await member();
    await SessionModel.updateOne({ userId: user.id }, { expiresAt: new Date(Date.now() - 1) });
    expect((await b.get('/users/me/sessions')).status).toBe(401);
    expect(await b.me()).toBeNull();
  });
  it('get a new token while in use, and the old one stops after a moment', async () => {
    const { b, user } = await member();
    const old = b.agent.jar.getCookie('pv_session', {
      path: '/',
      domain: '127.0.0.1',
      secure: false,
      script: false,
    } as never)!.value;
    await SessionModel.updateOne({ userId: user.id }, { renewedAt: new Date(Date.now() - 2 * 3_600_000) });
    const { headers } = await b.get('/auth/session');
    const next = cookie(headers).split(/[=;]/)[1];
    expect(next).toHaveLength(43);
    expect(next).not.toBe(old);
    const withOld = new Browser();
    withOld.headers = { cookie: `pv_session=${old}` };
    expect(await withOld.me()).not.toBeNull(); // a request that was already on its way
    await SessionModel.updateOne({ userId: user.id }, { previousUntil: new Date(Date.now() - 1) });
    expect(await withOld.me()).toBeNull();
    expect(await b.me()).not.toBeNull();
  });
  it('signing out ends it on the server, not only in the browser', async () => {
    const { b, email } = await member();
    const { headers } = await signIn(email);
    const kept = new Browser();
    kept.headers = { cookie: cookie(headers).split(';')[0] };
    kept.csrf = (await kept.get('/auth/session')).body.csrf;
    expect((await kept.post('/auth/logout')).status).toBe(204);
    expect(await kept.me()).toBeNull();
    expect(await b.me()).not.toBeNull();
  });
  it('can be listed, ended one by one, and ended everywhere', async () => {
    const { b, email } = await member();
    const phone = new Browser();
    phone.headers = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19 Safari/604.1' };
    await phone.post('/auth/login', { email, password: PASSWORD, remember: true });
    const third = (await signIn(email)).b;
    const { sessions } = (await b.get('/users/me/sessions')).body;
    expect(sessions).toHaveLength(3);
    expect(sessions[0].current).toBe(true);
    const onPhone = sessions.find((s) => s.device === 'Safari on iPhone')!;
    expect(onPhone).toMatchObject({ phone: true, current: false });
    expect((await b.call('delete', `/users/me/sessions/${onPhone.id}`)).status).toBe(204);
    expect(await phone.me()).toBeNull();
    expect((await b.post('/auth/logout-all')).status).toBe(204);
    expect(await third.me()).toBeNull();
    expect(await b.me()).toBeNull();
  });
});

describe('a forgotten password', () => {
  const ask = (email: string) => new Browser().post('/auth/forgot-password', { email });
  const tokenFor = async (email: string) => /#token=([\w-]{43})/.exec((await waitForLetter(email, /Reset/)).text)![1];
  const next = 'amber-Harbour-77';
  const send = (token: string, password = next) =>
    new Browser().post('/auth/reset-password', { token, password, confirmPassword: password });

  it('answers the same whether or not there is an account, and only writes to real ones', async () => {
    const { email } = await member();
    const nobody = newEmail();
    const [a, c] = [await ask(email), await ask(nobody)];
    expect(a.status).toBe(202);
    expect(a.body).toEqual(c.body);
    await tokenFor(email);
    expect(await letters(nobody)).toHaveLength(0);
  });
  it('sets the new password, signs out every device and works only once', async () => {
    const { b, email, user } = await member();
    await ask(email);
    const token = await tokenFor(email);
    const row = (await PasswordResetModel.findOne({ userId: user.id }))!;
    expect(row.tokenHash).not.toContain(token);
    expect(row.expiresAt.getTime() - Date.now()).toBeGreaterThan(14 * 60_000);
    expect(row.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(15 * 60_000);
    expect((await new Browser().post('/auth/reset-password/check', { token })).status).toBe(200);
    expect((await send(token)).status).toBe(200);
    expect(await b.me()).toBeNull();
    expect((await signIn(email)).status).toBe(401);
    expect((await signIn(email, next)).status).toBe(200);
    expect((await send(token)).body.error!.code).toBe('RESET_INVALID');
    await waitForLetter(email, /was changed/);
  });
  it('refuses a made-up link, an old one, and one that was replaced', async () => {
    expect((await send('x'.repeat(43))).body.error!.code).toBe('RESET_INVALID');
    const { email, user } = await member();
    await ask(email);
    const first = await tokenFor(email);
    await ask(email);
    await expect.poll(async () => (await letters(email)).filter((l) => /Reset/.test(l.subject)).length).toBe(2);
    const second = await tokenFor(email);
    expect((await send(first)).body.error!.code).toBe('RESET_INVALID');
    await PasswordResetModel.updateOne({ userId: user.id }, { expiresAt: new Date(Date.now() - 1) });
    expect((await send(second)).body.error!.code).toBe('RESET_INVALID');
    expect((await signIn(email)).status).toBe(200);
  });
  it('refuses a weak password and keeps the link usable', async () => {
    const { email } = await member();
    await ask(email);
    const token = await tokenFor(email);
    expect((await send(token, 'password12')).status).toBe(400);
    expect((await send(token)).status).toBe(200);
  });
});

it('changing the password needs the old one, and signs out the other devices', async () => {
  const { b, email } = await member();
  const other = (await signIn(email)).b;
  const to = { password: 'amber-Harbour-77', confirmPassword: 'amber-Harbour-77' };
  const bad = await b.post('/auth/change-password', { currentPassword: 'wrong', ...to });
  expect(Object.keys(bad.body.error!.fields!)).toEqual(['currentPassword']);
  expect((await b.post('/auth/change-password', { currentPassword: PASSWORD, ...to })).status).toBe(200);
  expect(await b.me()).not.toBeNull();
  expect(await other.me()).toBeNull();
  expect((await signIn(email, to.password)).status).toBe(200);
});
