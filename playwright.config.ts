import { defineConfig, devices } from '@playwright/test';
// Loads `.env.ports` over inherited values, so a Ticket worktree runs on its own ports.
import './env-ports.mjs';

const appPort = Number(process.env['PORT']);
const apiPort = Number(process.env['API_PORT']);
const ci = Boolean(process.env['CI']);

export default defineConfig({
  testDir: './e2e',
  // One worker: every test shares one in-memory Mock API, so tests that write would race.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: ci,
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${String(appPort)}`,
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
      port: apiPort,
      reuseExistingServer: false,
    },
    {
      command: 'npm start',
      url: `http://localhost:${String(appPort)}`,
      reuseExistingServer: !ci,
      timeout: 180_000,
    },
  ],
});
