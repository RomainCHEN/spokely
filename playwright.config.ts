import { defineConfig, devices } from "@playwright/test";
import { devServerPort } from "./playwright-server";

const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;
const port = devServerPort();

// Playwright re-imports this config in every worker process. Pin the derived
// port in the environment of the run so the main process (which starts the
// server) and its workers (which build the page URLs) agree on one port.
if (!externalBaseURL && !process.env.PLAYWRIGHT_PORT) process.env.PLAYWRIGHT_PORT = String(port);

const baseURL = externalBaseURL || `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: externalBaseURL
    ? undefined
    : {
        command: `pnpm dev --port ${port}`,
        url: `http://localhost:${port}`,
        // Never attach to a server this run did not start: another worktree
        // may have one on a port we happened to pick.
        reuseExistingServer: false,
        timeout: 120_000,
      },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /practice\.spec\.ts/,
    },
    {
      // RSI shadowing records the microphone. Give this project Chromium's
      // fake media device and a pre-granted microphone so MediaRecorder gets a
      // stream without a permission prompt.
      name: "chromium-practice",
      testMatch: /practice\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        permissions: ["microphone"],
        launchOptions: {
          args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
        },
      },
    },
  ],
});
