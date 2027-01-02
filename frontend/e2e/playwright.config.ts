import { defineConfig } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL || 'http://localhost:3000';

export default defineConfig({
  testDir: '.',
  testIgnore: ['**/unit/**', '**/hieu-nang-tro-nang.spec.ts'],
  timeout: 120_000,
  retries: 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: BASE,
    storageState: { cookies: [], origins: [{ origin: new URL(BASE).origin, localStorage: [{ name: 'pe-da-chao', value: '1' }] }] },
    viewport: { width: 1600, height: 1000 },
    headless: true,
    trace: 'retain-on-failure',
  },

  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: 'npm run build && npm run start',
    cwd: '..',
    url: 'http://localhost:3000',
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
