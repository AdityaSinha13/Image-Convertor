import { Redis } from 'ioredis';
import { env } from './environment';

/** Null when no address is set. Attempts are then counted in MongoDB. */
export const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, { enableOfflineQueue: false, maxRetriesPerRequest: 1, lazyConnect: true })
  : null;

let told = false;
redis?.on('error', (e) => {
  if (!told) console.error('Redis is not answering. Attempts are counted in memory until it does.', e.message);
  told = true;
});
redis?.on('ready', () => (told = false));

export const connectRedis = async (): Promise<void> => void (await redis?.connect().catch(() => {}));
export const redisReady = (): boolean => redis?.status === 'ready';
