import { defineConfig, devices } from '@playwright/test';

const installedBrowserPath = process.env.ENGRAIN_BROWSER_EXECUTABLE;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:5174', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'npm run dev -- --configLoader runner --host 127.0.0.1 --port 5174', url: 'http://127.0.0.1:5174', reuseExistingServer: !process.env.CI, timeout: 120000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], ...(installedBrowserPath ? { launchOptions: { executablePath: installedBrowserPath } } : {}) } }],
});
