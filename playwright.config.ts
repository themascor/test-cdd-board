import { defineConfig, devices } from '@playwright/test';
// Loads `.env.ports` over inherited values, so a Ticket worktree runs on its own ports.
import './env-ports.mjs';

const APP_PORT = Number(process.env['PORT']);
const API_PORT = Number(process.env['API_PORT']);
const CI = Boolean(process.env['CI']);

export default defineConfig({
  testDir: './e2e',
  // AD-33: the PWA tests need the production build and run with `npm run e2e:pwa`.
  testIgnore: '**/e2e/pwa/**',
  // One worker: every test shares one in-memory Mock API, so tests that write would race.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: CI,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${String(APP_PORT)}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // The design is 1920 wide; token and layout assertions depend on this width.
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
  ],
  webServer: [
    {
      // Never reused: a leftover Mock API fails loudly ("is already used") instead of
      // serving dirty in-memory data.
      command: 'npm run start:api',
      port: API_PORT,
      reuseExistingServer: false,
    },
    {
      command: 'npm start',
      url: `http://localhost:${String(APP_PORT)}`,
      reuseExistingServer: !CI,
      timeout: 180_000,
    },
  ],
});
