import { defineConfig, devices } from "@playwright/test";

// E2E_BASE_URL targets a deployed site; without it Playwright starts `pnpm dev`.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
    testDir: "e2e",
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    reporter: process.env.CI ? "github" : "list",
    use: { baseURL, trace: "retain-on-failure" },
    projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
    webServer: process.env.E2E_BASE_URL
        ? undefined
        : {
              command: "pnpm dev",
              url: baseURL,
              reuseExistingServer: true,
              timeout: 120_000,
          },
});
