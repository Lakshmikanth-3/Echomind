import { defineConfig, devices } from '@playwright/test';

// Precondition (documented, not auto-spawned): both the real backend
// (:3000) and this Next.js app (:3001) must already be running before
// `npm run test:e2e`. Auto-spawning them here would mean every local E2E
// run silently triggers expensive real Minds/Pollinations/Edge TTS calls
// as a side effect of `webServer` boot — deliberately avoided.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'test-results/frontend.json' }]],
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
