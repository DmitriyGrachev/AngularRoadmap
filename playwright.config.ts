import { defineConfig } from '@playwright/test';

/** Empty means the browser Playwright downloaded itself. Also msedge, chrome or a path to a browser. */
const browser = process.env['BROWSER'] ?? '';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  use: {
    baseURL: 'http://127.0.0.1:4300', headless: true,
    ...(/[\\/]/.test(browser) ? { launchOptions: { executablePath: browser } } : browser ? { channel: browser } : {}),
  },
  webServer: {
    command: process.platform === 'win32' ? 'npm.cmd run site' : 'npm run site',
    url: 'http://127.0.0.1:4300',
    reuseExistingServer: true,
    timeout: 120_000
  }
});
