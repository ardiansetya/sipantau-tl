import { defineConfig } from "@playwright/test";

// Runs against a production build. Reseed before running: `npx prisma db seed`.
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  use: { baseURL: "http://localhost:3100", channel: "chrome", trace: "retain-on-failure" },
  webServer: { command: "npm run start -- -p 3100", url: "http://localhost:3100/login", reuseExistingServer: true },
});
