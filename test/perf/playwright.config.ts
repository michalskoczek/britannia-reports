import { defineConfig } from '@playwright/test';

import { PerfOptions } from './lib/fixtures';

/**
 * The performance check (`npm run perf:measure`), apart from `playwright.config.ts` so that
 * `npm run e2e` and CI never run it. It starts nothing and signs in to nothing: it attaches to a
 * Chrome that is already signed in, on the account `npm run perf:seed` filled.
 */
export default defineConfig<PerfOptions>({
  testDir: '.',
  testMatch: 'performance.spec.ts',
  outputDir: './.output/playwright',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // One hundred PDFs, five times over, on a processor slowed down four times.
  timeout: 30 * 60_000,
  expect: { timeout: 60_000 },
  use: { actionTimeout: 60_000 },
  reporter: [['list'], ['./lib/results-reporter.ts']],
  projects: [
    { name: 'desktop', use: { profile: 'desktop' } },
    { name: 'phone', use: { profile: 'phone' } },
  ],
});
