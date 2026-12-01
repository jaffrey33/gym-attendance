import { expect, test } from "@playwright/test";
import { admin, adminPage as openAdminPage, signedInPage } from "./helpers";

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page).toHaveTitle("Gym Attendance");
  await expect(
    page.getByRole("heading", { name: "Staff sign in" }),
  ).toBeVisible();
});

test("admin manages staff; roles are enforced; deactivation ends access", async ({
  browser,
}) => {
  const staff = {
    email: `staff-${Date.now()}@gym.test`,
    password: "staff-pass-123",
  };

  const adminPage = await openAdminPage(browser);
  await adminPage.getByRole("link", { name: "Users" }).click();
  await adminPage.getByRole("button", { name: "Add user" }).click();
  const dialog = adminPage.getByRole("dialog");
  await dialog.getByLabel("Name").fill("E2E Staff");
  await dialog.getByLabel("Email").fill(staff.email);
  await dialog.getByLabel("Temporary password").fill(staff.password);
  await dialog.getByRole("button", { name: "Create user" }).click();
  await expect(
    adminPage.getByRole("cell", { name: staff.email, exact: true }),
  ).toBeVisible();

  // The only admin can't demote themself (assumes a fresh DB with one admin, as in CI).
  await adminPage
    .getByRole("combobox", { name: `Role for ${admin.email}` })
    .click();
  await adminPage.getByRole("option", { name: "STAFF" }).click();
  await expect(adminPage.locator('p[role="alert"]')).toHaveText(
    /last active admin/,
  );

  const staffPage = await signedInPage(browser, staff.email, staff.password);
  await expect(staffPage.getByRole("link", { name: "Users" })).toHaveCount(0);
  await staffPage.goto("/admin/users");
  await expect(staffPage.getByRole("heading", { name: /403/ })).toBeVisible();

  await adminPage
    .getByRole("button", { name: `Deactivate ${staff.email}` })
    .click();
  await expect(
    adminPage
      .getByRole("row", { name: new RegExp(staff.email) })
      .getByText("Deactivated"),
  ).toBeVisible();

  // Deactivation revokes sessions and blocks new sign-ins.
  await staffPage.goto("/");
  await expect(staffPage).toHaveURL(/\/login$/);
  await staffPage.getByLabel("Email").fill(staff.email);
  await staffPage.getByLabel("Password").fill(staff.password);
  await staffPage.getByRole("button", { name: "Sign in" }).click();
  await expect(staffPage.locator('p[role="alert"]')).toBeVisible();
});
