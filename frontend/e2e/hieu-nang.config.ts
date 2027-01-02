import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.HIEU_NANG_PORT) || 3112;
const BASE = process.env.E2E_BASE_URL || `http://localhost:${PORT}`;

export default defineConfig({
  testDir: '.',
  testMatch: 'hieu-nang-tro-nang.spec.ts',
  timeout: 240_000,
  globalTimeout: 20 * 60_000,
  retries: 0,
  workers: 1,
  outputDir: '../test-results',
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]] : [['list']],
  use: {
    baseURL: BASE,
    headless: true,
    trace: 'off',
    channel: process.env.PW_CHANNEL,
    launchOptions: {
      executablePath: process.env.PW_CHROMIUM,
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'],
    },
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run build && npm run start -- --port ${PORT}`,
        cwd: '..',
        url: BASE,
        timeout: 300_000,
        reuseExistingServer: false,
        stdout: 'ignore',
        stderr: 'pipe',
      },
});
