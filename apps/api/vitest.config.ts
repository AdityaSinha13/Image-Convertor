import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './tests/services.ts',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts'],
    testTimeout: 20_000,
    hookTimeout: 120_000,
    env: {
      NODE_ENV: 'test',
      CLIENT_URL: 'http://localhost:5173',
      SESSION_SECRET: 'only-for-tests-session-secret-0123456789',
      COOKIE_SECRET: 'only-for-tests-cookie-secret-9876543210',
      EMAIL_FROM: 'PixelVolt <no-reply@test.local>',
    },
  },
});
