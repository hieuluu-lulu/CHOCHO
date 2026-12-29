import { defineConfig, devices } from '@playwright/test';
import { SETTINGS_KEY } from './src/data/settings';

const PORT = 4173;
const baseURL = `http://localhost:${String(PORT)}`;
/**
 * Where the windows of a test ask for each other: an exchange of their own on this machine, and
 * not the public one of PeerJS. Its address is built into the game, so that this build has a
 * folder of its own and is never the one that is published.
 */
const EXCHANGE = { port: 4170, path: '/signals' } as const;
const exchangeURL = `http://localhost:${String(EXCHANGE.port)}${EXCHANGE.path}`;
const OUT_DIR = 'dist-e2e';

/** Settings of which only this one is not as the game begins with. */
const NO_TET = {
  name: SETTINGS_KEY,
  value: JSON.stringify({ version: 1, settings: { tet: 'off' } }),
};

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
    // Whatever the calendar says while they run, the tests find the village as it is all year.
    storageState: { cookies: [], origins: [{ origin: baseURL, localStorage: [NO_TET] }] },
  },
  projects: [
    // The `chromium` channel is the full browser in headless mode. Unlike the default headless shell
    // it renders on the GPU and supports pointer lock.
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], channel: 'chromium' } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7 landscape'], channel: 'chromium' } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 15 landscape'] } },
  ],
  webServer: [
    {
      command: `npx peerjs --port ${String(EXCHANGE.port)} --path ${EXCHANGE.path}`,
      url: exchangeURL,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `npx vite build --outDir ${OUT_DIR} && npx vite preview --outDir ${OUT_DIR} --port ${String(PORT)} --strictPort`,
      env: { VITE_EXCHANGE: exchangeURL },
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
