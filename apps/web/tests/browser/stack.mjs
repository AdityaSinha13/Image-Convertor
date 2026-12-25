/* Everything the browser tests need, for real: MongoDB, a test inbox, and the finished app served by the finished server. */
import { spawn, spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { startMailbox } from '../../../../tools/dev/mailbox.mjs';
import { startMongo } from '../../../../tools/dev/mongo.mjs';

const root = resolve(import.meta.dirname, '../../../..');
for (const [folder, args] of [
  ['apps/web', ['node_modules/vite/bin/vite.js', 'build']],
  ['apps/api', ['build.mjs']],
])
  if (spawnSync(process.execPath, args, { cwd: join(root, folder), stdio: ['ignore', 'ignore', 'inherit'] }).status)
    process.exit(1);

const [mongo, mailbox] = await Promise.all([startMongo(), startMailbox({ smtp: 1026, http: 8026 })]);
const server = spawn(process.execPath, ['dist/server.js'], {
  cwd: join(root, 'apps/api'),
  stdio: ['ignore', 'ignore', 'inherit'],
  env: {
    ...process.env,
    NODE_ENV: 'test',
    PORT: '4173',
    CLIENT_URL: 'http://127.0.0.1:4173',
    MONGODB_URI: mongo.uri,
    REDIS_URL: '',
    BREVO_API_KEY: '',
    SESSION_SECRET: 'only-for-tests-session-secret-0123456789',
    COOKIE_SECRET: 'only-for-tests-cookie-secret-9876543210',
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(mailbox.smtp),
    EMAIL_FROM: 'PixelVolt <no-reply@test.local>',
    // The tests come from one address and register more people than one address may
    TEST_NO_LIMITS: '1',
  },
});
const stop = async () => {
  server.kill();
  await Promise.allSettled([mongo.stop(), mailbox.stop()]);
  process.exit(0);
};
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => void stop());
server.once('exit', () => void stop());
