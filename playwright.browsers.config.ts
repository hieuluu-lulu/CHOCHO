import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * The desktop browsers that `npm run test:e2e` leaves out: Chrome and Edge as they are installed
 * on this machine, Firefox (`npx playwright install firefox`) and WebKit in a desktop window. Run
 * it before a release, or for a change that a browser may take differently.
 */
export default defineConfig({
  ...base,
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
