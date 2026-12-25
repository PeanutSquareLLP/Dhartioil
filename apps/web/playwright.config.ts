import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import { defineConfig, devices } from "@playwright/test";

/** Same repo-root `.env*` loading as `next.config.js` so E2E sees `SEED_ADMIN_*`, `DATABASE_URL`, etc. */
const webRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(webRoot, "..", "..");
for (const name of [".env", ".env.local"] as const) {
  const file = path.join(repoRoot, name);
  if (fs.existsSync(file)) {
    dotenv.config({ path: file, override: name === ".env.local" });
  }
}
/** Next also loads env from the app directory when running `next dev` here. */
for (const name of [".env", ".env.local"] as const) {
  const file = path.join(webRoot, name);
  if (fs.existsSync(file)) {
    dotenv.config({ path: file, override: name === ".env.local" });
  }
}

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const isCi = process.env.CI === "1" || process.env.CI === "true";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/admin.json",
      },
      dependencies: ["setup"],
      testIgnore: [/auth\.setup\.ts/, /auth-gate\.spec\.ts/],
    },
    {
      name: "unauthenticated",
      use: { ...devices["Desktop Chrome"] },
      testMatch: [/auth-gate\.spec\.ts/],
    },
  ],
  webServer: {
    command: "bun run dev",
    // The e2e suite covers the admin, which is off by default.
    env: { CMS_ENABLED: "1" },
    url: baseURL,
    reuseExistingServer: !isCi,
    timeout: 120_000,
  },
});
