import { defineConfig, devices } from "@playwright/test";

const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/rekodi_e2e_test";

/** Runs against the production build, so run `npm run build` first. */
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: "http://localhost:3101", ...devices["Desktop Chrome"], launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  webServer: {
    command: "npx tsx --conditions=react-server tests/e2e/seed.ts && npx next start -p 3101",
    url: "http://localhost:3101/api/health",
    reuseExistingServer: false,
    env: {
      DATABASE_URL, APP_URL: "http://localhost:3101", APP_SECRET: "end-to-end-test-secret-0123456789abcdef", CRON_SECRET: "cron",
      WHATSAPP_APP_SECRET: "meta", WHATSAPP_VERIFY_TOKEN: "verify", WHATSAPP_ACCESS_TOKEN: "", ANTHROPIC_API_KEY: "", TRANSCRIBE_URL: "",
    },
  },
});
