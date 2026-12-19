import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './packages/altair-api/test',
  testMatch: 'mockatoo-sign-in.spec.ts',
  timeout: 120_000,
  use: { browserName: 'chromium', headless: true },
});
