import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const file = resolve(import.meta.dirname, '../../.env');
const beside = resolve(import.meta.dirname, '../.env'); // when running from dist
for (const f of [file, beside]) if (process.env.NODE_ENV !== 'test' && existsSync(f)) process.loadEnvFile(f);

const text = z.string().trim().default('');
const secret = z.string().min(32, 'must be at least 32 characters');

const Schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    CLIENT_URL: z.url().transform((u) => u.replace(/\/+$/, '')),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
    REDIS_URL: text,
    SESSION_SECRET: secret,
    COOKIE_SECRET: secret,
    SMTP_HOST: text,
    SMTP_PORT: z.preprocess((v) => v || undefined, z.coerce.number().int().optional()),
    SMTP_USER: text,
    SMTP_PASSWORD: text,
    EMAIL_FROM: z.string().includes('@'),
    BREVO_API_KEY: text,
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    /** Folders of the finished app and of version 2.0. Empty means the usual places in this project. */
    WEB_DIR: text,
    V2_DIR: text,
  })
  .superRefine((v, ctx) => {
    const no = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (v.SESSION_SECRET === v.COOKIE_SECRET) no('COOKIE_SECRET', 'must differ from SESSION_SECRET');
    if (v.NODE_ENV !== 'production') return;
    if (!v.CLIENT_URL.startsWith('https://')) no('CLIENT_URL', 'must start with https:// in production');
    if (!v.SMTP_HOST && !v.BREVO_API_KEY)
      no('SMTP_HOST', 'set SMTP_HOST or BREVO_API_KEY, or nobody can verify an email');
    if (v.EMAIL_FROM.includes('example.com')) no('EMAIL_FROM', 'must be an address you own');
  });

// Render knows the address of the site before anyone else does
const read = Schema.safeParse({
  ...process.env,
  CLIENT_URL: process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL,
});
if (!read.success) {
  // Names what is wrong without ever printing a value
  console.error('PixelVolt cannot start. Check these settings in apps/api/.env:');
  for (const i of read.error.issues) console.error(`  ${i.path.join('.')}: ${i.message}`);
  process.exit(1);
}
export const env = read.data;
export const production = env.NODE_ENV === 'production';
