import { defineConfig, devices } from '@playwright/test';

/** The address of nginx: it serves the app and proxies `/api` to the gateway. */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost';
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './specs',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI
    ? [['html', { open: 'never' }], ['github']]
    : [['list'], ['html', { open: 'never' }]],
  use: { baseURL },
  projects: [
    {
      // Gets one access token per role and saves them. nginx limits the sign-in routes to
      // 30 requests a minute, so the tests must not sign in once per test.
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: 'ui',
      testDir: './specs/ui',
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        // Recorded for every UI test, kept only when the test fails.
        video: 'retain-on-failure',
      },
    },
    {
      name: 'api',
      testDir: './specs/api',
      dependencies: ['setup'],
    },
  ],
});
