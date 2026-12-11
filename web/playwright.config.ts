// Playwright: end-to-end tests in a real browser (issue #393).
// The unit tests (Vitest + jsdom) replace MapLibre with a double because
// jsdom has no WebGL; these tests cover what only a real map can show.
// The API is simulated per test with page.route, so no backend or database
// is needed: the Vite dev server alone serves the SPA.

import { defineConfig, devices } from '@playwright/test';

const PORT = 5180;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // MapLibre needs WebGL; headless Chromium provides it via SwiftShader.
        launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
      },
    },
  ],
  webServer: {
    command: `pnpm exec vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: {
      // Any non-empty token: every /api request is answered by page.route.
      VITE_AUTH_TOKEN: 'e2e-token',
      // Exposes the MapLibre instance on its container (see MapView.tsx).
      VITE_E2E: '1',
    },
  },
});
