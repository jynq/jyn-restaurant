import { defineConfig, devices } from "@playwright/test";

// Testy chodzą na zbudowanym kliencie i prawdziwym Workerze (wrangler dev), z pustą bazą przy każdym uruchomieniu.
const PORT = 8799;
const STATE = "test-results/.wrangler-state";

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  expect: { timeout: 7_000 },
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, locale: "pl-PL", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command:
      `node -e "require('fs').rmSync('${STATE}',{recursive:true,force:true})" && npx wrangler dev --config apps/worker/wrangler.jsonc ` +
      `--port ${PORT} --persist-to ${STATE} --var TOKEN_SECRET:test-secret --var KITCHEN_PASSWORD:test-haslo`,
    url: `http://localhost:${PORT}/health`,
    timeout: 60_000,
  },
});
