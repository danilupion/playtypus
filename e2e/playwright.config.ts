import { defineConfig, devices } from '@playwright/test';

import { apiEnv, originOf, PLAUSIBLE_PORT, STACKS, WEB_PORT } from './env.ts';

const { main } = STACKS;
const ORIGIN = originOf(main);

// Against production builds, which turbo makes first. Each test has its own room, so they run at the same time.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  use: {
    baseURL: ORIGIN,
    // What isn't there by now isn't coming.
    actionTimeout: 5000,
    locale: 'en-GB',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } },
    },
  ],
  webServer: [
    {
      name: 'api',
      command: 'node dist/server.js',
      cwd: '../apps/api',
      url: `http://127.0.0.1:${main.api}/healthz`,
      env: apiEnv(main),
    },
    {
      name: 'web',
      command: 'node apps/web/server.js',
      cwd: '../apps/web/.next/standalone',
      url: `http://127.0.0.1:${WEB_PORT}/healthz`,
      env: {
        HOSTNAME: '127.0.0.1',
        PORT: String(WEB_PORT),
        OPERATOR_NAME: 'An example name',
        OPERATOR_EMAIL: 'hello@example.test',
        PLAUSIBLE_URL: `http://127.0.0.1:${PLAUSIBLE_PORT}`,
      },
    },
    {
      name: 'plausible',
      command: 'node plausible.ts',
      url: `http://127.0.0.1:${PLAUSIBLE_PORT}/received`,
    },
    { name: 'gateway', command: 'node gateway.ts', url: `${ORIGIN}/gateway-healthz` },
  ],
});
