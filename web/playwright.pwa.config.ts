import { defineConfig, devices } from '@playwright/test';

/**
 * Runs against the production build/preview because the service worker is
 * only generated for production (vite-plugin-pwa).
 */
export default defineConfig({
  testDir: './e2e-pwa',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:4173/Darwins-Canvas/',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run preview -- --port 4173',
    url: 'http://localhost:4173/Darwins-Canvas/',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
