import { defineConfig, devices } from '@playwright/test';
// Loads `.env.ports` over inherited values, so a Ticket worktree runs on its own ports.
import './env-ports.mjs';

// AD-33: the PWA tests run against the production build, served over HTTP with its service worker.
// They share the ports of `npm run e2e` because the two runs go one after the other.
const APP_PORT = Number(process.env['PORT']);
const CI = Boolean(process.env['CI']);

export default defineConfig({
  testDir: './e2e/pwa',
  // One worker: the tests share one hosting server, one Mock API and one copy of the build.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: CI,
  reporter: CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-pwa' }]]
    : 'list',
  // Not the dev run's folders, so one run never clears the other's report.
  outputDir: 'test-results-pwa',
  use: {
    baseURL: `http://localhost:${String(APP_PORT)}`,
    serviceWorkers: 'allow',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
  ],
  webServer: {
    // Builds the app, then serves it with the Mock API. Never reused: the copy must be fresh.
    command: 'node scripts/serve-pwa.mjs',
    // The Mock API starts after the server listens, so wait for an `/api` answer.
    url: `http://localhost:${String(APP_PORT)}/api/accounts`,
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
