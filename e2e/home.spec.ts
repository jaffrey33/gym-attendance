import { expect, test } from "@playwright/test";

test("home page shows the app name", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Gym Attendance");
  await expect(
    page.getByRole("heading", { name: "Gym Attendance" }),
  ).toBeVisible();
});
