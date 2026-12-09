import path from "node:path";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { test as setup } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const authFile = path.join(__dirname, ".auth", "admin.json");

setup("authenticate as admin", async ({ page }) => {
  setup.setTimeout(60_000);
  await mkdir(path.dirname(authFile), { recursive: true });
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@peanutsquare.local";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "changeme";
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Continue" }).click();
  try {
    await page.waitForURL(/\/admin/, { timeout: 55_000 });
  } catch {
    const url = page.url();
    if (url.includes("error=credentials")) {
      throw new Error(
        `Admin login failed (invalid email or password). E2E used email "${email}". ` +
          `Load the same SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD as your DB seed (playwright.config loads repo-root .env.local).`,
      );
    }
    throw new Error(`Timed out waiting for /admin after login. Last URL: ${url}`);
  }
  await page.context().storageState({ path: authFile });
});
