import { expect, test } from "@playwright/test";
import { adminPage, pageAs, unique } from "./helpers";

test("API routes reject signed-out callers", async ({ request }) => {
  expect((await request.post("/api/plans", { data: {} })).status()).toBe(401);
  expect((await request.get("/api/members")).status()).toBe(401);
  expect((await request.post("/api/members", { data: {} })).status()).toBe(401);
});

test("admin manages plans; prices round-trip in pesos", async ({ browser }) => {
  const page = await adminPage(browser);
  const name = `E2E Monthly ${unique()}`;
  await page.getByRole("link", { name: "Plans" }).click();

  await page.getByRole("button", { name: "Add plan" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Price (₱)").fill("1500");
  await dialog.getByRole("button", { name: "Save plan" }).click();
  const row = page.getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("₱1,500.00");
  await expect(row).toContainText("30 days");

  // Editing shows pesos, not centavos.
  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await expect(page.getByRole("dialog").getByLabel("Price (₱)")).toHaveValue(
    "1500",
  );
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: `Archive ${name}` }).click();
  await expect(row).toContainText("Archived");

  // Visit packs need a limit (client and server share the rule).
  await page.getByRole("button", { name: "Add plan" }).click();
  await dialog.getByLabel("Name").fill(`E2E Pack ${unique()}`);
  await dialog.getByRole("combobox", { name: "Type" }).click();
  await page.getByRole("option", { name: "Visit pack" }).click();
  await dialog.getByRole("button", { name: "Save plan" }).click();
  await expect(
    dialog.getByText("Visit packs need a visit limit"),
  ).toBeVisible();
});

test("staff registers a member with a QR code but can't ban", async ({
  browser,
}) => {
  const page = await pageAs(browser, "STAFF");
  const last = `Tester${unique()}`;

  await page.getByRole("link", { name: "Members" }).click();
  await page.getByRole("link", { name: "Add member" }).click();
  await page.getByLabel("First name").fill("Ana");
  await page.getByLabel("Last name").fill(last);
  await page.getByLabel("Email (optional)").fill(`${last}@example.test`);
  await page.getByRole("combobox", { name: "Status" }).click();
  await expect(page.getByRole("option", { name: "BANNED" })).toHaveCount(0);
  await page.getByRole("option", { name: "ACTIVE", exact: true }).click();
  await page.getByRole("button", { name: "Create member" }).click();

  await expect(
    page.getByRole("heading", { name: `Ana ${last}` }),
  ).toBeVisible();
  const qr = page.getByRole("img", { name: /^QR code for [A-HJ-NP-Z2-9]{8}$/ });
  await expect(qr).toBeVisible();
  await expect(qr.locator("svg")).toHaveCount(1);
  const memberId = page.url().split("/").pop()!;

  // Search matches across first and last name.
  await page.goto(`/members?q=${encodeURIComponent(`ana ${last}`)}`);
  await expect(page.getByRole("link", { name: `Ana ${last}` })).toBeVisible();

  // The server refuses a ban from staff even if the UI is bypassed.
  const res = await page.request.patch(`/api/members/${memberId}`, {
    data: {
      firstName: "Ana",
      lastName: last,
      email: "",
      phone: "",
      notes: "",
      status: "BANNED",
    },
  });
  expect(res.status()).toBe(403);

  // Duplicate emails are rejected with a field error.
  await page.goto("/members/new");
  await page.getByLabel("First name").fill("Dup");
  await page.getByLabel("Last name").fill(last);
  await page.getByLabel("Email (optional)").fill(`${last}@example.test`);
  await page.getByRole("button", { name: "Create member" }).click();
  await expect(page.getByText("Another member has this email")).toBeVisible();
});

test("trainer can view members but not change them", async ({ browser }) => {
  const page = await pageAs(browser, "TRAINER");

  await page.getByRole("link", { name: "Members" }).click();
  await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add member" })).toHaveCount(0);
  await page.goto("/members/new");
  await expect(page.getByRole("heading", { name: /403/ })).toBeVisible();
  expect((await page.request.post("/api/members", { data: {} })).status()).toBe(
    403,
  );
  expect((await page.request.post("/api/plans", { data: {} })).status()).toBe(
    403,
  );
  expect((await page.request.get("/api/members?q=a")).status()).toBe(200);
});

test("staff uploads a member photo", async ({ browser }) => {
  test.skip(
    !process.env.SUPABASE_SERVICE_ROLE_KEY,
    "Supabase Storage isn't configured",
  );
  const page = await adminPage(browser);
  const last = `Photo${unique()}`;
  await page.goto("/members/new");
  await page.getByLabel("First name").fill("Pia");
  await page.getByLabel("Last name").fill(last);
  await page.getByRole("button", { name: "Create member" }).click();
  await expect(
    page.getByRole("heading", { name: `Pia ${last}` }),
  ).toBeVisible();

  // 1x1 PNG
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  await page
    .getByLabel(/^Photo/)
    .setInputFiles({ name: "p.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Upload photo" }).click();
  await expect(
    page.getByRole("img", { name: `Photo of Pia ${last}` }),
  ).toBeVisible();
});
