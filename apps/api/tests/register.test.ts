import mongoose, { type Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { UserModel } from '../src/models/User';
import { VerificationModel } from '../src/models/VerificationToken';
import { Browser, codeFor, form, letters, member, newEmail, PASSWORD, signIn, wrong } from './people';

const waitOver = (userId: Types.ObjectId) =>
  VerificationModel.updateOne({ userId }, { sentAt: new Date(Date.now() - 61_000) });
const find = async (email: string) => (await UserModel.findOne({ normalizedEmail: email.toLowerCase() }))!;

describe('creating an account', () => {
  it('stores it unverified, with a hash and never the password', async () => {
    const b = new Browser();
    const email = newEmail();
    const { status, body, headers } = await b.post('/auth/register', form(email));
    expect(status).toBe(201);
    expect(body).toMatchObject({ sent: true, pending: { expiresIn: 600, resendIn: 60 } });
    expect(body.pending!.email).toMatch(/^p•+@example\.com$/);
    expect(headers['set-cookie']).toHaveLength(1);
    expect(headers['set-cookie'][0]).toMatch(/^pv_verify=.*HttpOnly; SameSite=Lax/);
    const raw = (await mongoose.connection.collection('users').findOne({ normalizedEmail: email }))!;
    expect(raw).toMatchObject({ emailVerified: false, accountStatus: 'pending_verification', role: 'user' });
    expect(raw.passwordHash).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(raw)).not.toContain(PASSWORD);
    expect(await b.me()).toBeNull();
  });
  it.each([
    ['an address without a host', { email: 'asha@' }, 'email'],
    ['a common password in disguise', { password: 'P@ssw0rd2026!', confirmPassword: 'P@ssw0rd2026!' }, 'password'],
    ['a short password', { password: 'aB3$x', confirmPassword: 'aB3$x' }, 'password'],
    ['a password with the name in it', { password: 'asharao-1', confirmPassword: 'asharao-1' }, 'password'],
    ['two different passwords', { confirmPassword: `${PASSWORD}x` }, 'confirmPassword'],
    ['terms not accepted', { acceptTerms: false }, 'acceptTerms'],
    ['a link as a name', { fullName: 'Win at prize.com' }, 'fullName'],
  ])('refuses %s', async (_what, change, field) => {
    const email = newEmail();
    const { status, body } = await new Browser().post('/auth/register', form(email, change));
    expect(status).toBe(400);
    expect(Object.keys(body.error!.fields!)).toEqual([field]);
    expect(await UserModel.countDocuments({ normalizedEmail: email })).toBe(0);
  });
  it('refuses fields nobody asked for, so nobody can register as an admin', async () => {
    const { status } = await new Browser().post('/auth/register', form(newEmail(), { role: 'admin' }));
    expect(status).toBe(400);
  });
  it('refuses an address that has an account, however it is written', async () => {
    const { email } = await member();
    const { status, body } = await new Browser().post('/auth/register', form(`  ${email.toUpperCase()} `));
    expect(status).toBe(409);
    expect(body.error!.code).toBe('EMAIL_TAKEN');
  });
  it('lets only one of two simultaneous registrations make the account', async () => {
    const email = newEmail();
    const all = await Promise.all([1, 2, 3].map(() => new Browser().post('/auth/register', form(email))));
    expect(await UserModel.countDocuments({ normalizedEmail: email })).toBe(1);
    expect(all.every((r) => r.status === 201 || r.status === 409 || r.status === 429)).toBe(true);
  });
  it('still makes the account when the mail server refuses the letter, and says that nothing was sent', async () => {
    const b = new Browser();
    const { status, body } = await b.post('/auth/register', form(`asha-${Date.now()}@refused.test`));
    expect(status).toBe(201);
    expect(body).toMatchObject({ sent: false, pending: { resendIn: 0, expiresIn: 0 } });
    // Trying again is possible at once
    expect(await b.post('/auth/resend-code')).toMatchObject({ status: 200, body: { sent: false } });
    expect((await b.post('/auth/verify-email', { code: '123456' })).body.error!.code).toBe('CODE_EXPIRED');
  });
});

describe('the code', () => {
  it('has six digits, is kept only as a hash, and is in the letter and nowhere else', async () => {
    const b = new Browser();
    const email = newEmail();
    const answer = await b.post('/auth/register', form(email));
    const code = await codeFor(email);
    expect(code).toMatch(/^\d{6}$/);
    const [letter] = await letters(email);
    expect(letter.html).toContain(code);
    expect(letter.subject).not.toContain(code);
    expect(letter.html).toContain('Hello Asha,');
    const row = await VerificationModel.findOne({ userId: (await find(email))._id }).lean();
    for (const place of [answer, row]) expect(JSON.stringify(place)).not.toContain(code);
  });
  it('confirms the address, signs the person in, and works only once', async () => {
    const b = new Browser();
    const email = newEmail();
    await b.post('/auth/register', form(email));
    const code = await codeFor(email);
    const { status, body } = await b.post('/auth/verify-email', { code });
    expect(status).toBe(200);
    expect(body.user).toMatchObject({ email, fullName: 'Asha Rao', status: 'active', onboarded: false });
    expect(await b.me()).toMatchObject({ email });
    expect(await find(email)).toMatchObject({ emailVerified: true, accountStatus: 'active', removeAt: null });
    const again = await b.post('/auth/verify-email', { code });
    expect(again).toMatchObject({ status: 410, body: { error: { code: 'NO_VERIFICATION' } } });
  });
  it('is refused when it is wrong, and locks after five tries even for the right code', async () => {
    const b = new Browser();
    const email = newEmail();
    await b.post('/auth/register', form(email));
    const code = await codeFor(email);
    for (const left of [4, 3, 2, 1]) {
      const r = await b.post('/auth/verify-email', { code: wrong(code) });
      expect(r).toMatchObject({ status: 400, body: { error: { code: 'CODE_WRONG', left } } });
    }
    expect((await b.post('/auth/verify-email', { code: wrong(code) })).body.error!.code).toBe('CODE_LOCKED');
    expect((await b.post('/auth/verify-email', { code })).body.error!.code).toBe('CODE_LOCKED');
    expect((await find(email)).emailVerified).toBe(false);
  });
  it('counts guesses that arrive at the same moment', async () => {
    const b = new Browser();
    const email = newEmail();
    await b.post('/auth/register', form(email));
    const code = await codeFor(email);
    const all = await Promise.all(
      Array.from({ length: 12 }, () => b.post('/auth/verify-email', { code: wrong(code) })),
    );
    expect(all.filter((r) => r.body.error!.code === 'CODE_WRONG')).toHaveLength(4);
  });
  it('stops working after ten minutes', async () => {
    const b = new Browser();
    const email = newEmail();
    await b.post('/auth/register', form(email));
    const code = await codeFor(email);
    const { _id } = await find(email);
    const row = (await VerificationModel.findOne({ userId: _id }))!;
    expect(row.codeExpiresAt!.getTime() - row.sentAt!.getTime()).toBe(10 * 60_000);
    await VerificationModel.updateOne({ userId: _id }, { codeExpiresAt: new Date(Date.now() - 1) });
    expect(await b.post('/auth/verify-email', { code })).toMatchObject({
      status: 410,
      body: { error: { code: 'CODE_EXPIRED' } },
    });
  });
  it('can be sent again after a minute, and the old one stops working', async () => {
    const b = new Browser();
    const email = newEmail();
    await b.post('/auth/register', form(email));
    const first = await codeFor(email);
    const early = await b.post('/auth/resend-code');
    expect(early).toMatchObject({ status: 429, body: { error: { code: 'RESEND_WAIT' } } });
    expect(early.body.error!.retryAfter).toBeGreaterThan(55);
    await waitOver((await find(email))._id);
    expect(await b.post('/auth/resend-code')).toMatchObject({ status: 200, body: { sent: true } });
    const second = await codeFor(email);
    expect(await letters(email)).toHaveLength(2);
    if (first !== second)
      expect((await b.post('/auth/verify-email', { code: first })).body.error!.code).toBe('CODE_WRONG');
    expect((await b.post('/auth/verify-email', { code: second })).status).toBe(200);
  });
  it('is useless in another browser', async () => {
    const email = newEmail();
    await new Browser().post('/auth/register', form(email));
    const r = await new Browser().post('/auth/verify-email', { code: await codeFor(email) });
    expect(r).toMatchObject({ status: 410, body: { error: { code: 'NO_VERIFICATION' } } });
  });
  it('cannot be used to take over an address that a stranger registered first', async () => {
    const email = newEmail();
    const stranger = new Browser();
    await stranger.post(
      '/auth/register',
      form(email, { password: 'strangers-Choice-9', confirmPassword: 'strangers-Choice-9' }),
    );
    const owner = new Browser();
    await waitOver((await find(email))._id);
    expect((await owner.post('/auth/register', form(email, { fullName: 'The Owner' }))).status).toBe(201);
    const code = await codeFor(email);
    expect((await stranger.post('/auth/verify-email', { code })).status).toBe(410);
    expect((await owner.post('/auth/verify-email', { code })).body.user.fullName).toBe('The Owner');
    expect((await signIn(email, 'strangers-Choice-9')).status).toBe(401);
    expect((await signIn(email)).status).toBe(200);
  });
});
