import { defineConfig } from "@playwright/test";

// Uses the locally installed Google Chrome (channel: "chrome") so no browser
// download is required.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: "http://localhost:3100",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: "npm run build && npx next start -p 3100",
    url: "http://localhost:3100",
    // Always start a fresh server so a dev server with a real key is never reused.
    reuseExistingServer: false,
    timeout: 240_000,
    // The browser tests cover prepared demo mode. An empty key overrides any
    // ANTHROPIC_API_KEY in .env.local, so the tests never call the model API.
    env: { ANTHROPIC_API_KEY: "" },
  },
});
