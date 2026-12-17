import { defineConfig, devices } from '@playwright/test';

// Runs against a local copy of the site by default. Set BASE_URL to test the live site instead.
const live = process.env.BASE_URL;
export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  retries: 0,
  reporter: 'list',
  use: { baseURL: live || 'http://localhost:4173', trace: 'off' },
  webServer: live ? undefined : { command: 'node tests/serve.mjs', url: 'http://localhost:4173', reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
});
