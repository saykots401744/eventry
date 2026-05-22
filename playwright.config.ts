import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "github" : "html",

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "on-first-retry",
  },

  projects: [
    // Auth setup runs first — logs in and saves session cookies to disk
    {
      name: "attendee-setup",
      testMatch: "**/auth.setup.ts",
      use: { storageState: undefined },
    },

    // All tests that need no auth
    {
      name: "public",
      testMatch: "**/public.spec.ts",
    },

    // Auth form tests (login/register UI) — no pre-logged-in state
    {
      name: "auth",
      testMatch: "**/auth.spec.ts",
    },

    // Attendee tests — reuse saved auth state
    {
      name: "attendee",
      testMatch: "**/attendee.spec.ts",
      dependencies: ["attendee-setup"],
      use: { storageState: "tests/e2e/.auth/attendee.json" },
    },

    // Organizer tests — reuse saved auth state
    {
      name: "organizer",
      testMatch: "**/organizer.spec.ts",
      dependencies: ["attendee-setup"],
      use: { storageState: "tests/e2e/.auth/organizer.json" },
    },

    // API smoke tests
    {
      name: "api",
      testMatch: "**/api.spec.ts",
    },
  ],

  // In CI: serve the production build. Locally: reuse the already-running dev server.
  webServer: {
    command: process.env.CI ? "npm run start" : "npm run dev",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
