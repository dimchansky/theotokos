import { defineConfig, devices } from '@playwright/test'

const preview = 'http://127.0.0.1:4173/theotokos/'
export default defineConfig({
  testDir: './tests',
  workers: 3,
  timeout: 60000,
  reporter: 'list',
  use: {
    baseURL: process.env.CHECK_URL ?? preview,
    actionTimeout: 8000,
    locale: 'ru-RU',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.CHECK_URL
    ? undefined
    : {
        command: 'pnpm preview --host 127.0.0.1 --port 4173 --strictPort',
        url: preview,
        reuseExistingServer: false,
      },
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'webkit', use: { ...devices['iPhone 14'], browserName: 'webkit' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], browserName: 'firefox' } },
  ],
})
