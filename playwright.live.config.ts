import { defineConfig, devices } from "@playwright/test";

/**
 * The live smoke: real providers against an instance the caller names, no
 * local dev server. `pnpm e2e` uses `playwright.config.ts` and never runs it.
 */
export default defineConfig({
  testDir: "tests/live",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: "list",
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
