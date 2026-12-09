import { expect, test } from "@playwright/test";

test.describe("unauthenticated", () => {
  test("redirects /admin to login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
  });
});
