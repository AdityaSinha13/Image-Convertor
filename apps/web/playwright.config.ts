import { defineConfig, devices } from '@playwright/test';

/* These run against the finished builds, not the development server: a worker can work in one and fail in the other. */
const args = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
// Set PV_CHROMIUM to use a browser other than the one Playwright installs
const launchOptions = { args, executablePath: process.env.PV_CHROMIUM || undefined };
const site = 'http://127.0.0.1:4173';
/** The signed-in browser that most tests start from. */
const MEMBER = 'test-results/.member/state.json';

export default defineConfig({
  testDir: 'tests/browser',
  timeout: 60_000,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: site, launchOptions, trace: 'retain-on-failure' },
  projects: [
    { name: 'member', testMatch: 'member.setup.ts' },
    {
      name: 'desktop',
      use: { viewport: { width: 1440, height: 900 }, storageState: MEMBER },
      testIgnore: ['phone.spec.ts', 'accounts.spec.ts', 'member.setup.ts'],
      dependencies: ['member'],
    },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], launchOptions, storageState: MEMBER },
      testMatch: 'phone.spec.ts',
      dependencies: ['member'],
    },
    // These start as visitors
    { name: 'accounts', use: { viewport: { width: 1440, height: 900 } }, testMatch: 'accounts.spec.ts' },
  ],
  webServer: [
    {
      command: 'node tests/browser/stack.mjs',
      url: `${site}/api/health`,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command:
        'pnpm build:static && pnpm vite preview --mode static --outDir dist-static --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
