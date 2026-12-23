import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3116',
    timezoneId: 'Asia/Kolkata',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'npx --no-install next start -p 3116 -H 127.0.0.1',
    url: 'http://127.0.0.1:3116',
    env: {
      DEMO_MODE: 'true',
      VIDSRC_BASE_URL: 'https://vidsrc.io',
      VIDBOLT_BASE_URL: 'https://vidbolt.xyz',
    },
  },
})
