// Playwright: the browser tests in e2e/.
// Run with: npm run e2e (no window), npm run e2e:watch (Playwright's window).
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1400, height: 900 } };

export default defineConfig({
  testDir: "e2e",
  // One browser at a time: on some Windows PCs, several starting together often stall on their
  // first page load. For the same reason a failed test is tried once more; one that only passes
  // the second time is reported as "flaky", so it stays visible.
  workers: 1,
  retries: 1,
  forbidOnly: true, // a forgotten test.only must not silently skip the rest
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    timezoneId: "Australia/Sydney",
    locale: "en-AU",
    trace: "retain-on-failure",
  },
  projects: [
    // The everyday tests (npm run e2e)
    { name: "chromium", testIgnore: "drawing.spec.js", use: desktop },
    // The before-and-after comparison (npm run drawing:record, npm run drawing:compare)
    {
      name: "drawing",
      testMatch: "drawing.spec.js",
      retries: 0,
      snapshotPathTemplate: "{testDir}/drawing-record/{arg}{ext}",
      use: desktop,
    },
  ],
  webServer: {
    command: `node tools/serve.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: true,
  },
});
