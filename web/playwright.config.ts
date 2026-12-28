import { defineConfig, devices } from "@playwright/test";

/** Tests run against a finished build: run `npm run build` first. Set BASE_PATH for both to test hosting under a path. */
const address = `http://localhost:3100${process.env.BASE_PATH ?? ""}`;
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  // Tests open relative addresses such as "en/journey", so the closing slash matters.
  use: { baseURL: `${address}/`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } }, testIgnore: /speed/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /(story|pages)\.spec/ },
    // Timings need a quiet machine, so these run last and one at a time.
    { name: "speed", testMatch: /speed/, fullyParallel: false, dependencies: ["desktop", "phone"], use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: { command: "npx next start -p 3100", url: `${address}/en`, reuseExistingServer: false },
});
