// Готовый файл: настройки Playwright для трекера.
import { defineConfig } from '@playwright/test';

/** Пусто — браузер, который скачал сам Playwright. Ещё можно msedge, chrome или путь к файлу браузера. */
const browser = process.env['BROWSER'] ?? '';

export default defineConfig({
  testDir: '.',
  testIgnore: 'starter/**',
  // Сервер один на всех, и тесты меняют одни и те же заявки. Поэтому они идут по очереди.
  workers: 1,
  timeout: 20_000,
  expect: { timeout: 4_000 },
  forbidOnly: Boolean(process.env['CI']),
  reporter: [['list'], ['html', { open: 'never', outputFolder: '../../playwright-report' }]],
  outputDir: '../../test-results',
  use: {
    baseURL: process.env['TRACKER_URL'] ?? 'http://127.0.0.1:8080',
    viewport: { width: 1280, height: 800 },
    actionTimeout: 4_000,
    // Запись всего, что было на странице. Хранится только для упавших тестов.
    trace: 'retain-on-failure',
    ...(/[\\/]/.test(browser) ? { launchOptions: { executablePath: browser } } : browser ? { channel: browser } : {}),
  },
});
