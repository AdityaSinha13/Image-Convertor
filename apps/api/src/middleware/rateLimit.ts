import { normalizeEmail } from '@pixelvolt/shared';
import type { Request, RequestHandler } from 'express';
import mongoose from 'mongoose';
import {
  RateLimiterMemory,
  RateLimiterMongo,
  RateLimiterRedis,
  RateLimiterRes,
  type RateLimiterAbstract,
} from 'rate-limiter-flexible';
import { env } from '../config/environment';
import { redis } from '../config/redis';
import { Failure } from '../utils/failure';
import { hashToken } from '../utils/tokens';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/* points: how often, duration: in how many seconds */
const LIMITS = {
  all: { points: 600, duration: 5 * MINUTE },
  registerIp: { points: 10, duration: HOUR },
  loginPair: { points: 8, duration: 15 * MINUTE },
  loginIp: { points: 50, duration: HOUR },
  loginEmail: { points: 60, duration: 24 * HOUR },
  codeIp: { points: 40, duration: HOUR },
  sendIp: { points: 20, duration: HOUR },
  sendEmail: { points: 8, duration: 24 * HOUR },
  resetIp: { points: 20, duration: HOUR },
  resetEmail: { points: 4, duration: HOUR },
  password: { points: 10, duration: 15 * MINUTE },
} as const;
export type LimitName = keyof typeof LIMITS;

const made = new Map<LimitName, RateLimiterAbstract>();
function limiter(name: LimitName): RateLimiterAbstract {
  const known = made.get(name);
  if (known) return known;
  const options = { ...LIMITS[name], keyPrefix: `pv:${name}` };
  // Counting goes on in memory if the store stops answering. It never simply lets everyone through.
  const insuranceLimiter = new RateLimiterMemory(options);
  const one = redis
    ? new RateLimiterRedis({ ...options, storeClient: redis, insuranceLimiter })
    : new RateLimiterMongo({ ...options, storeClient: mongoose.connection, tableName: 'ratelimits', insuranceLimiter });
  made.set(name, one);
  return one;
}

/** Addresses are hashed first, so the list of counters is not a list of people. */
export const emailKey = (email: string): string => hashToken(normalizeEmail(email));
export const ipKey = (req: Request): string => req.ip ?? 'unknown';

const inWords = (s: number): string =>
  s < 90 ? `${s} seconds` : s < 5400 ? `${Math.ceil(s / 60)} minutes` : `${Math.ceil(s / 3600)} hours`;

/** Only the browser tests turn this off, and only a server that was started for tests listens to it. */
const off = env.NODE_ENV === 'test' && process.env.TEST_NO_LIMITS === '1';

export async function count(name: LimitName, key: string): Promise<void> {
  if (off) return;
  try {
    await limiter(name).consume(key);
  } catch (e) {
    if (!(e instanceof RateLimiterRes)) throw e;
    const retryAfter = Math.max(1, Math.ceil(e.msBeforeNext / 1000));
    throw new Failure(429, 'TOO_MANY', `Too many tries. Wait ${inWords(retryAfter)}, then try again.`, { retryAfter });
  }
}
export const forgive = async (name: LimitName, key: string): Promise<void> => void (await limiter(name).delete(key));
export const giveBack = async (name: LimitName, key: string): Promise<void> =>
  void (await limiter(name).reward(key, 1));

export const limitAll: RequestHandler = async (req, _res, next) => {
  await count('all', ipKey(req));
  next();
};
