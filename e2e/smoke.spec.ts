import { expect, test } from "@playwright/test";

// Read-only checks, safe against production: `SMOKE_URL=https://… npm run test:smoke`.
// They also run in the normal E2E suite against localhost.

test("signed-out visitors land on the sign-in page", async ({ page }) => {
  for (const path of ["/", "/kiosk", "/reports"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  await expect(
    page.getByRole("heading", { name: "Staff sign in" }),
  ).toBeVisible();
});

test("pages send the security headers", async ({ request }) => {
  const res = await request.get("/login");
  expect(res.status()).toBe(200);
  const h = res.headers();
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["permissions-policy"]).toContain("camera=(self)");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("the API refuses signed-out callers", async ({ request }) => {
  expect((await request.get("/api/members")).status()).toBe(401);
  expect(
    (await request.post("/api/checkins", { data: { code: "X" } })).status(),
  ).toBe(401);
  expect(
    (
      await request.get(
        "/api/reports/attendance.csv?from=2026-01-01&to=2026-01-01",
      )
    ).status(),
  ).toBe(401);
});
