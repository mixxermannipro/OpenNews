import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 20_000,
  retries: process.env.CI ? 2 : 0,
  workers: 2,
  use: {
    baseURL: 'http://localhost:3099',
    locale: 'de-DE',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.OPENNEWS_TEST_BROWSER || undefined },
  },
  projects: [
    {
      name: 'desktop',
      use: { viewport: { width: 1280, height: 900 } },
    },
    {
      name: 'mobile',
      testMatch: /core-flow\.spec\.ts/,
      use: { viewport: { width: 390, height: 844 }, hasTouch: true },
    },
  ],
  webServer: {
    command: 'npm run build && npm start',
    url: 'http://localhost:3099/api/health',
    timeout: 90_000,
    reuseExistingServer: !process.env.CI,
    env: { PORT: '3099', NODE_ENV: 'production' },
  },
});
