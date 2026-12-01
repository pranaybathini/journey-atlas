import { defineConfig } from "@playwright/test";

const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  // GitHub's two-core runners draw the 3D globe in software, several times slower than a laptop
  timeout: ci ? 420_000 : 120_000,
  expect: { timeout: ci ? 30_000 : 5_000 },
  retries: ci ? 2 : 0,
  workers: 1,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    ["json", { outputFile: "test-results/results.json" }],
  ],
  use: {
    baseURL: "http://localhost:3100",
    viewport: { width: 1280, height: 800 },
    // locally everything is recorded so the report can be browsed; on CI only failures, to save CPU
    screenshot: ci ? "only-on-failure" : "on",
    video: ci ? "retain-on-failure" : "on",
    trace: ci ? "retain-on-failure" : "on",
  },
  webServer: {
    command: "pnpm exec next start -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
