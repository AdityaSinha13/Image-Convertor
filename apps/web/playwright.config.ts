import { defineConfig, devices } from '@playwright/test';

/* These run against the finished builds, not the development server: a worker can work in one and fail in the other. */
const args = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
// Set PV_CHROMIUM to use a browser other than the one Playwright installs
const launchOptions = { args, executablePath: process.env.PV_CHROMIUM || undefined };
const site = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: 'tests/browser',
  timeout: 60_000,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: site, launchOptions, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } }, testIgnore: 'phone.spec.ts' },
    { name: 'phone', use: { ...devices['Pixel 7'], launchOptions }, testMatch: 'phone.spec.ts' },
  ],
  webServer: [
    {
      command: 'pnpm build && pnpm preview --host 127.0.0.1 --strictPort --bypass-lock',
      url: site,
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
