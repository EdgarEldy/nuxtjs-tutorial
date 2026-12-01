import { defineConfig, devices } from '@playwright/test'

// Browser flows run against a local Nuxt server rather than a real backend.
export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:3100', ...devices['Desktop Chrome'] },
  webServer: {
    command: 'yarn dev --host 127.0.0.1 --port 3100',
    url: 'http://127.0.0.1:3100/forbidden',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
