import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const baseURL = `http://localhost:${String(PORT)}`;

/** Smoke tests run against the production bundle, not the dev server. */
export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/keepAwake.ts',
  fullyParallel: true,
  // Every page renders on the GPU. More than four at once starve an integrated one until the
  // simulation falls behind real time and the waits in the tests run out.
  workers: 4,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    // The `chromium` channel is the full browser in headless mode. Unlike the default headless shell
    // it renders on the GPU and supports pointer lock.
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], channel: 'chromium' } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7 landscape'], channel: 'chromium' } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 15 landscape'] } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
