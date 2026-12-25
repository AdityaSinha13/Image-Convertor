/* One file for the server. Installed packages stay outside it. Our own shared package is TypeScript, so it goes in. */
import { build } from 'esbuild';

await build({
  entryPoints: ['src/server.ts', 'src/account-tool.ts'],
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  external: [
    '@node-rs/argon2',
    'express',
    'helmet',
    'ioredis',
    'mongoose',
    'nodemailer',
    'rate-limiter-flexible',
    'zod',
  ],
});
