import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { CODE_LENGTH } from '@pixelvolt/shared';
import { env } from '../config/environment';

/** 256 random bits, as 43 characters that are safe in cookies and links. */
export const newToken = (): string => randomBytes(32).toString('base64url');
export const newCode = (): string => String(randomInt(10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');

/* Keyed, so a stolen database is not enough to try all million codes against the stored value */
const keyed = (key: string, kind: string, value: string): string =>
  createHmac('sha256', key).update(`${kind}:${value}`).digest('base64url');

export const hashToken = (token: string): string => keyed(env.SESSION_SECRET, 'token', token);
export const hashCode = (userId: string, code: string): string => keyed(env.SESSION_SECRET, `code:${userId}`, code);
export const csrfFor = (sessionId: string): string => keyed(env.COOKIE_SECRET, 'csrf', sessionId);

export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
