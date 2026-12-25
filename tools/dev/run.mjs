/* Runs all of PixelVolt on this computer.

   pnpm dev              the app and the server while you work on them, at http://localhost:5173
   pnpm preview          the finished build, served by the server itself, at http://localhost:4000
   pnpm account EMAIL    shows or changes an account, see apps/api/src/account-tool.ts

   Needs only Node.js. Without MONGODB_URI it starts a MongoDB for this project and keeps the data in .data.
   Without an email service it starts a test inbox at http://localhost:8025. */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { startMailbox } from './mailbox.mjs';
import { startMongo } from './mongo.mjs';

const root = resolve(import.meta.dirname, '../..');
const api = join(root, 'apps/api');
const web = join(root, 'apps/web');
const [mode, ...rest] = process.argv.slice(2);
const finished = mode === '--finished';

const file = join(api, '.env');
if (!existsSync(file)) {
  const secret = () => randomBytes(32).toString('base64url');
  writeFileSync(
    file,
    readFileSync(`${file}.example`, 'utf8')
      .replace(/^SESSION_SECRET=$/m, `SESSION_SECRET=${secret()}`)
      .replace(/^COOKIE_SECRET=$/m, `COOKIE_SECRET=${secret()}`),
  );
  console.log('Made apps/api/.env with two new secrets.');
}
process.loadEnvFile(file);

/** The program of a package, run with Node directly so that it works the same on Windows. */
const bin = (folder, name, entry = name) => {
  const require = createRequire(join(folder, 'package.json'));
  let at = dirname(require.resolve(name));
  while (!existsSync(join(at, 'package.json')) || !JSON.parse(readFileSync(join(at, 'package.json'), 'utf8')).bin)
    at = dirname(at);
  const found = JSON.parse(readFileSync(join(at, 'package.json'), 'utf8')).bin;
  return join(at, typeof found === 'string' ? found : found[entry]);
};

const stops = [];
const env = { ...process.env };
// Where the database of a running `pnpm dev` is, so `pnpm account` can use it at the same time
const note = join(root, '.data/address');
if (mode === '--account' && !env.MONGODB_URI && existsSync(note)) env.MONGODB_URI = readFileSync(note, 'utf8');
if (!env.MONGODB_URI) {
  console.log('Starting MongoDB. The first time it is downloaded, which can take a few minutes.');
  try {
    const mongo = await startMongo(join(root, '.data/mongo'));
    env.MONGODB_URI = mongo.uri;
    stops.push(mongo.stop);
    if (mode !== '--account') {
      writeFileSync(note, mongo.uri);
      stops.push(() => rmSync(note, { force: true }));
    }
  } catch (e) {
    console.error(`MongoDB did not start: ${e.message}
Is PixelVolt already running in another window? Otherwise put the address of a MongoDB in apps/api/.env, for example a free
MongoDB Atlas cluster. README.md explains how.`);
    process.exit(1);
  }
}
if (mode === '--account') {
  const { status } = spawnSync(process.execPath, [bin(api, 'tsx'), 'src/account-tool.ts', ...rest], {
    cwd: api,
    env,
    stdio: 'inherit',
  });
  for (const stop of stops) await stop();
  process.exit(status ?? 1);
}
if (!env.SMTP_HOST && !env.BREVO_API_KEY)
  try {
    stops.push((await startMailbox()).stop);
  } catch {
    // Something already listens there, such as Mailpit from docker compose
  }

const running = [];
let closing = false;
const close = async (code = 0) => {
  if (closing) return;
  closing = true;
  for (const p of running) p.kill('SIGTERM');
  await Promise.all(running.map((p) => p.exitCode ?? new Promise((ok) => p.once('exit', ok))));
  await Promise.allSettled(stops.map((stop) => stop()));
  process.exit(code);
};
const run = (cwd, args, more = {}) => {
  const p = spawn(process.execPath, args, { cwd, env: { ...env, ...more }, stdio: 'inherit' });
  p.once('exit', (code) => void close(code ?? 0));
  running.push(p);
};
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => void close());

const port = env.PORT || '4000';
const address = finished ? `http://localhost:${port}` : 'http://localhost:5173';
if (finished) {
  for (const [folder, args] of [
    [web, [bin(web, 'vite'), 'build']],
    [api, ['build.mjs']],
  ])
    if (spawnSync(process.execPath, args, { cwd: folder, stdio: 'inherit' }).status) await close(1);
  run(api, ['dist/server.js'], { NODE_ENV: 'development', CLIENT_URL: address });
} else {
  run(api, [bin(api, 'tsx'), 'watch', '--clear-screen=false', 'src/server.ts'], { NODE_ENV: 'development' });
  run(web, [bin(web, 'vite')], { PV_API: `http://127.0.0.1:${port}` });
}
console.log(`
PixelVolt    ${address}
Test inbox   ${env.SMTP_HOST || env.BREVO_API_KEY ? 'not used, emails are really sent' : 'http://localhost:8025'}
`);
