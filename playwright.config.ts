import { defineConfig, devices } from '@playwright/test'

/**
 * Uçtan uca testler derlenmiş uygulamaya karşı çalışır:
 * - 5192: tanıtım derlemesi (.work/showcase-dist) — /__showcase ile sentetik veri yüklenebilir
 * - 5191: üretim derlemesi (dist) — tanıtım verisi ve rotası bulunmamalı
 * Önce: npm run build && npm run build:showcase
 * WebKit sonuçları Safari/iPhone testinin yerine geçmez.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: '.work/e2e-results.json' }]],
  use: { locale: 'tr-TR', timezoneId: 'Europe/Istanbul', trace: 'retain-on-failure', acceptDownloads: true },
  webServer: [
    { command: 'npx vite preview --outDir .work/showcase-dist --port 5192 --strictPort', port: 5192, reuseExistingServer: true },
    { command: 'npx vite preview --port 5191 --strictPort', port: 5191, reuseExistingServer: true },
  ],
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'], baseURL: 'http://localhost:5192' }, testIgnore: /screenshots\.spec/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 }, baseURL: 'http://localhost:5192' }, testIgnore: /screenshots\.spec/ },
    { name: 'webkit', use: { ...devices['iPhone 14'], baseURL: 'http://localhost:5192' }, testIgnore: /screenshots\.spec/ },
    { name: 'screenshots', use: { browserName: 'chromium', baseURL: 'http://localhost:5192' }, testMatch: /screenshots\.spec/ },
  ],
})
