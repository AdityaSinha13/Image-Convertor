import { readFileSync } from 'node:fs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { SessionModel } from '../src/models/Session';
import { UserModel } from '../src/models/User';
import { api, app, Browser, form, member, newEmail, PASSWORD, signIn } from './people';

const PRIVATE = [
  ['get', '/users/me/sessions'],
  ['delete', '/users/me/sessions'],
  ['delete', '/users/me/sessions/0123456789abcdef01234567'],
  ['patch', '/users/me'],
  ['patch', '/users/me/settings'],
  ['put', '/users/me/interests'],
  ['post', '/users/me/onboarding'],
  ['get', '/users/me/avatar'],
  ['put', '/users/me/avatar'],
  ['delete', '/users/me/avatar'],
  ['post', '/auth/change-password'],
  ['post', '/auth/logout'],
  ['post', '/auth/logout-all'],
  ['get', '/admin/status'],
] as const;

describe('without a session', () => {
  it.each(PRIVATE)('%s %s is refused', async (method, path) => {
    expect(await new Browser().call(method, path)).toMatchObject({
      status: 401,
      body: { error: { code: 'NOT_SIGNED_IN' } },
    });
  });
  it('a made-up cookie is refused too', async () => {
    const b = new Browser();
    b.headers = { cookie: `pv_session=${'a'.repeat(43)}` };
    expect((await b.get('/users/me/sessions')).status).toBe(401);
  });
});

describe('one person and the data of another', () => {
  it('cannot see or end their sessions', async () => {
    const [a, c] = [await member(), await member()];
    const theirs = (await c.b.get('/users/me/sessions')).body.sessions[0];
    const mine = (await a.b.get('/users/me/sessions')).body.sessions;
    expect(mine.map((s) => s.id)).not.toContain(theirs.id);
    expect((await a.b.call('delete', `/users/me/sessions/${theirs.id}`)).status).toBe(404);
    expect((await a.b.call('delete', '/users/me/sessions/not-an-id')).status).toBe(404);
    expect(await c.b.me()).not.toBeNull();
    await a.b.call('delete', '/users/me/sessions');
    await a.b.post('/auth/logout-all');
    expect(await c.b.me()).not.toBeNull();
  });
  it('cannot name another owner, or a role, in a request', async () => {
    const [a, c] = [await member(), await member()];
    for (const extra of [
      { _id: c.user.id },
      { id: c.user.id },
      { ownerId: c.user.id },
      { userId: c.user.id },
      { role: 'admin' },
      { emailVerified: true },
    ])
      expect((await a.b.call('patch', '/users/me', { fullName: 'Taken Over', ...extra })).status).toBe(400);
    expect((await a.b.call('patch', `/users/me?userId=${c.user.id}`, { fullName: 'Only Mine' })).status).toBe(200);
    expect((await c.b.me()).fullName).toBe('Asha Rao');
    expect((await a.b.me()).role).toBe('user');
  });
  it('gets their own picture and settings, never the other ones', async () => {
    const [a, c] = [await member(), await member()];
    const png = readFileSync(new URL('../../web/public/brand/icon-192.png', import.meta.url));
    await a.b.agent
      .put(`${api}/users/me/avatar`)
      .set({ 'x-csrf-token': a.b.csrf, 'content-type': 'image/png' })
      .send(png)
      .expect(200);
    expect((await a.b.agent.get(`${api}/users/me/avatar`)).headers).toMatchObject({
      'content-type': 'image/png',
      'x-content-type-options': 'nosniff',
    });
    expect((await c.b.get(`/users/me/avatar?user=${a.user.id}`)).status).toBe(404);
    expect((await c.b.me()).avatar).toBeNull();
  });
});

describe('requests from other sites', () => {
  it('are refused by where they come from', async () => {
    const { b, email } = await member();
    const others: Record<string, string>[] = [
      { origin: 'https://evil.example' },
      { origin: 'null' },
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-site': 'same-site' },
    ];
    for (const headers of others) {
      b.headers = headers;
      expect(await b.post('/auth/logout')).toMatchObject({ status: 403, body: { error: { code: 'BAD_ORIGIN' } } });
      const visitor = new Browser();
      visitor.headers = headers;
      expect((await visitor.post('/auth/login', { email, password: PASSWORD, remember: false })).status).toBe(403);
    }
    b.headers = { origin: 'http://localhost:5173', 'sec-fetch-site': 'same-origin' };
    expect((await b.call('patch', '/users/me', { fullName: 'Asha R' })).status).toBe(200);
  });
  it('are refused without the security token, or with one from another session', async () => {
    const [a, c] = [await member(), await member()];
    for (const token of ['', 'x', c.b.csrf]) {
      a.b.headers = { 'x-csrf-token': token };
      expect(await a.b.post('/auth/logout')).toMatchObject({ status: 403, body: { error: { code: 'BAD_CSRF' } } });
    }
    a.b.headers = {};
    expect(await a.b.me()).not.toBeNull();
  });
  it('a plain form cannot be sent', async () => {
    const r = await request(app).post(`${api}/auth/login`).type('form').send({ email: 'a@example.com', password: 'x' });
    expect(r.status).toBe(400);
  });
});

describe('too many tries', () => {
  it('wrong passwords are stopped after eight, and the right one does not get through either', async () => {
    const { email } = await member();
    for (let i = 0; i < 8; i++) expect((await signIn(email, `wrong-${i}`)).status).toBe(401);
    const { status, body, headers } = await signIn(email);
    expect(status).toBe(429);
    expect(body.error).toMatchObject({ code: 'TOO_MANY', message: 'Too many tries. Wait 15 minutes, then try again.' });
    expect(Number(headers['retry-after'])).toBeGreaterThan(800);
  });
  it('signing in correctly does not use up tries', async () => {
    const { email } = await member();
    for (let i = 0; i < 10; i++) expect((await signIn(email)).status).toBe(200);
  });
  it('reset links and codes are limited', async () => {
    const email = newEmail();
    const ask = () => new Browser().post('/auth/forgot-password', { email });
    for (let i = 0; i < 4; i++) expect((await ask()).status).toBe(202);
    expect((await ask()).status).toBe(429);
    const all = [];
    for (let i = 0; i < 11; i++) all.push((await new Browser().post('/auth/register', form(newEmail()))).status);
    expect(all.at(-2)).toBe(201);
    expect(all.at(-1)).toBe(429);
  });
});

describe('what goes in', () => {
  it('database commands in place of text are refused', async () => {
    const { email } = await member();
    const r = await new Browser().post('/auth/login', { email: { $gt: '' }, password: { $ne: null }, remember: false });
    expect(r.status).toBe(400);
    expect((await new Browser().post('/auth/login', { email, password: { $ne: null }, remember: false })).status).toBe(
      400,
    );
  });
  it('a picture is judged by its content', async () => {
    const { b } = await member();
    const put = (data: Buffer) =>
      b.agent.put(`${api}/users/me/avatar`).set({ 'x-csrf-token': b.csrf, 'content-type': 'image/png' }).send(data);
    expect((await put(Buffer.from('<svg onload="alert(1)">'))).status).toBe(400);
    expect((await put(Buffer.alloc(0))).status).toBe(400);
    expect((await put(Buffer.alloc(200_000))).status).toBe(413);
    const large = readFileSync(new URL('../../web/public/brand/icon-192.png', import.meta.url));
    large.writeUInt32BE(9000, 16);
    expect((await put(large)).status).toBe(400);
  });
  it('unknown addresses and broken bodies get a proper answer', async () => {
    expect((await new Browser().get('/nothing')).status).toBe(404);
    const r = await request(app).post(`${api}/auth/login`).set('content-type', 'application/json').send('{"a":');
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).not.toMatch(/ at |node_modules|JSON/);
  });
});

it('only admins reach the admin address, and losing the role works at once', async () => {
  const { b, user } = await member();
  expect((await b.get('/admin/status')).status).toBe(403);
  await UserModel.updateOne({ _id: user.id }, { role: 'admin' });
  expect(await b.get('/admin/status')).toMatchObject({ status: 200, body: { database: 'ready' } });
  await UserModel.updateOne({ _id: user.id }, { role: 'user' });
  expect((await b.get('/admin/status')).status).toBe(403);
});

it('the database itself refuses accounts and sessions that make no sense', async () => {
  const { user } = await member();
  await expect(
    UserModel.create({ fullName: 'X Y', email: 'x@y.zz', normalizedEmail: 'x@y.zz', passwordHash: 'plain' }),
  ).rejects.toThrow(/passwordHash/);
  const doc = (await UserModel.findById(user.id))!;
  doc.emailVerified = false;
  await expect(doc.save()).rejects.toThrow(/confirmed/);
  const unique = (await UserModel.collection.indexes()).find((i) => i.key.normalizedEmail);
  expect(unique!.unique).toBe(true);
  expect((await SessionModel.collection.indexes()).some((i) => i.expireAfterSeconds === 0)).toBe(true);
});

it('settings follow the account, field by field', async () => {
  const { b, email } = await member();
  const patch = (data: object) => b.call('patch', '/users/me/settings', data);
  expect((await patch({ theme: 'light' })).status).toBe(409); // the first time everything is needed
  const all = {
    theme: 'dark',
    accent: 'volt',
    format: 'png',
    quality: 82,
    svgSide: 2000,
    naming: '{name}',
    auto: true,
    autoSave: false,
    saveAs: 'zip',
    bg: '#ffffff',
    keys: true,
    presets: [],
  };
  expect((await patch(all)).status).toBe(200);
  await patch({ theme: 'light' });
  await patch({ quality: 50 });
  expect((await patch({ quality: 5000 })).status).toBe(400);
  expect((await patch({ $where: '1' })).status).toBe(400);
  const { body } = await signIn(email);
  expect(body).toMatchObject({ settings: { ...all, theme: 'light', quality: 50 } });
});

it.skipIf(!process.env.REDIS_URL)('counting goes on when Redis stops answering', async () => {
  const { redis } = await import('../src/config/redis');
  const { email } = await member();
  redis!.disconnect();
  for (let i = 0; i < 8; i++) expect((await signIn(email, `wrong-${i}`)).status).toBe(401);
  expect((await signIn(email)).status).toBe(429);
  await redis!.connect();
});
