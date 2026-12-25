import type { ApiFailure, PendingView, SessionView, UserView } from '@pixelvolt/shared';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, inject } from 'vitest';
import type { Mail } from '../../../tools/dev/mailbox.mjs';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { connectRedis, redis } from '../src/config/redis';

export const app = createApp();
export const api = '/api/v1';
export const PASSWORD = 'violet-Lantern-42';

beforeAll(async () => {
  await connectDatabase();
  await connectRedis();
});
afterAll(async () => {
  await disconnectDatabase();
  redis?.disconnect();
});
/** Counters from one test would block the next. */
beforeEach(async () => {
  await mongoose.connection.collection('ratelimits').deleteMany({});
  await redis?.flushdb();
});

export interface Body extends Partial<ApiFailure> {
  user: UserView;
  csrf: string;
  pending: PendingView | null;
  sent: boolean;
  sessions: SessionView[];
}

/** A browser: it keeps cookies and sends the security token along, as the app does. */
export class Browser {
  agent = request.agent(app);
  csrf = '';
  headers: Record<string, string> = {};

  async call(method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, data?: object) {
    const r = this.agent[method](api + path).set({ 'x-csrf-token': this.csrf, ...this.headers });
    const answer = await (data ? r.send(data) : r);
    const result = { status: answer.status, body: answer.body as Body, headers: answer.headers };
    if (result.body?.csrf) this.csrf = result.body.csrf;
    return result;
  }
  get = (path: string) => this.call('get', path);
  post = (path: string, data: object = {}) => this.call('post', path, data);
  /** Null when nobody is signed in. */
  me = async () => (await this.get('/auth/session')).body.user;
}

export const form = (email: string, more: object = {}) => ({
  fullName: 'Asha Rao',
  email,
  password: PASSWORD,
  confirmPassword: PASSWORD,
  acceptTerms: true,
  ...more,
});

let n = 0;
export const newEmail = (): string => `person${++n}-${Math.random().toString(36).slice(2, 8)}@example.com`;

export const letters = async (to: string): Promise<Mail[]> =>
  ((await (await fetch(inject('inbox'))).json()) as Mail[]).filter(
    (l) => l.to.includes(to.toLowerCase()) || l.to.includes(to),
  );
/** Waits for letters that are sent after the answer. */
export async function waitForLetter(to: string, subject: RegExp): Promise<Mail> {
  await expect.poll(async () => (await letters(to)).some((l) => subject.test(l.subject)), { timeout: 5000 }).toBe(true);
  return (await letters(to)).find((l) => subject.test(l.subject))!;
}
export const codeFor = async (email: string): Promise<string> => {
  const letter = await waitForLetter(email, /verification code/);
  return /code is (\d{6})/.exec(letter.text)![1];
};
export const wrong = (code: string): string => (code[0] === '9' ? '1' : '9') + code.slice(1);

/** Someone who registered, confirmed the address and is signed in. */
export async function member(email = newEmail()) {
  const b = new Browser();
  expect((await b.post('/auth/register', form(email))).status).toBe(201);
  const { status, body } = await b.post('/auth/verify-email', { code: await codeFor(email) });
  expect(status).toBe(200);
  return { b, email, user: body.user };
}
export async function signIn(email: string, password = PASSWORD, remember = false) {
  const b = new Browser();
  return { b, ...(await b.post('/auth/login', { email, password, remember })) };
}
