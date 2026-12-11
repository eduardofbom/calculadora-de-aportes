import { defineConfig, devices } from "@playwright/test";

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: "./tests/browser",
  use: { baseURL: "http://localhost:3100", launchOptions: { executablePath } },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: undefined } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: undefined } },
  ],
  webServer: [{
    command: "node tests/fixtures/supabase.mjs",
    port: 3121,
    timeout: 15_000,
  }, {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: "http://localhost:3100",
    timeout: 30_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3121",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-fixture",
      PORTFOLIO_ORIGIN: "http://localhost:3100",
      PORTFOLIO_BRAPI_ENABLED: "false",
    },
  }],
});
