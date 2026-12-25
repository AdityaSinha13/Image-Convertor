import { createServer } from 'node:http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/environment';
import { connectRedis, redis } from './config/redis';

try {
  await connectDatabase();
} catch (e) {
  console.error('PixelVolt cannot reach MongoDB. Check MONGODB_URI.', e instanceof Error ? e.message : '');
  process.exit(1);
}
await connectRedis();
const server = createServer(createApp());
server.listen(env.PORT, () => console.info(`PixelVolt server is listening on port ${env.PORT}`));

let closing = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    if (closing) return;
    closing = true;
    // Requests that are running may finish
    server.close(async () => {
      await disconnectDatabase();
      redis?.disconnect();
      process.exit(0);
    });
    server.closeIdleConnections();
    setTimeout(() => process.exit(1), 10_000).unref();
  });
