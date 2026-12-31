import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Starts the app automatically before the tests run.
  webServer: {
    command: 'node ../app/server.js',
    url: 'http://localhost:3000/api/health',
    env: { ENABLE_TEST_API: '1' },
    reuseExistingServer: !process.env.CI,
  },
});
