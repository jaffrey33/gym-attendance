import { expect, test } from "@playwright/test";
import { adminPage, gymToday, memberWith, pageAs } from "./helpers";

test("a check-in shows on the dashboard, log and CSV, and can be checked out", async ({
  browser,
}) => {
  const admin = (await adminPage(browser)).request;
  const staff = await pageAs(browser, "STAFF");
  const member = await memberWith(
    staff.request,
    { type: "TIME", visitLimit: null, durationDays: 3 },
    admin,
  );
  const name = `Kai ${member.lastName}`;
  const res = await staff.request.post("/api/checkins", {
    data: { code: member.memberCode },
  });
  expect((await res.json()).result).toBe("GRANTED");

  // Dashboard: today's list, and a 3-day membership is ending soon with no renewal.
  await staff.goto("/");
  await expect(
    staff.getByRole("region", { name: "Latest check-ins today" }),
  ).toContainText(name);
  await expect(
    staff.getByRole("region", { name: "Ending in the next 7 days" }),
  ).toContainText(name);

  // Attendance log: set a check-out.
  await staff.getByRole("link", { name: "Attendance", exact: true }).click();
  const row = staff.getByRole("row", { name: new RegExp(name) });
  await row.getByRole("button", { name: `Set check-out for ${name}` }).click();
  await staff.getByRole("button", { name: "Save check-out" }).click();
  await expect(staff.getByRole("dialog")).toHaveCount(0);
  await expect(row.getByRole("cell").last()).toContainText(/\d{1,2}:\d{2}/);

  // Reports page renders both charts with table views.
  await staff.getByRole("link", { name: "Reports" }).click();
  await expect(
    staff.getByRole("heading", { name: "Check-ins per day" }),
  ).toBeVisible();
  await expect(
    staff.getByRole("heading", { name: "Peak hours" }),
  ).toBeVisible();

  // CSV: same range, one row per check-in, formula-safe.
  const csv = await staff.request.get(
    `/api/reports/attendance.csv?from=${gymToday()}&to=${gymToday()}`,
  );
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  const body = await csv.text();
  expect(body).toContain("checked_in_utc,");
  expect(body).toContain(`${member.memberCode},${name},code,`);

  // Peak hours count this check-in in its gym-time hour (catches a wrong AT TIME ZONE direction).
  const local = body
    .split("\r\n")
    .find((l) => l.includes(member.memberCode))!
    .split(",")[1]; // "YYYY-MM-DD HH:mm"
  const h = Number(local.slice(11, 13));
  const hourLabel = `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
  const peak = staff.getByRole("region", { name: "Peak hours" });
  await peak.getByText("Show as a table").click();
  const cell = peak
    .getByRole("row", { name: new RegExp(`^${hourLabel} `) })
    .getByRole("cell")
    .last();
  expect(Number(await cell.textContent())).toBeGreaterThanOrEqual(1);

  const bad = await staff.request.get(
    "/api/reports/attendance.csv?from=2026-12-02&to=2026-12-01",
  );
  expect(bad.status()).toBe(400);
});

test("check-out must be after check-in", async ({ browser }) => {
  const admin = (await adminPage(browser)).request;
  const staff = await pageAs(browser, "STAFF");
  const member = await memberWith(
    staff.request,
    { type: "TIME", visitLimit: null },
    admin,
  );
  await staff.request.post("/api/checkins", {
    data: { code: member.memberCode },
  });
  await staff.goto("/attendance");
  const row = staff.getByRole("row", {
    name: new RegExp(`Kai ${member.lastName}`),
  });
  await row.getByRole("button", { name: /Set check-out/ }).click();
  await staff.getByLabel("Check-out time").fill("2000-01-01T08:00");
  await staff.getByRole("button", { name: "Save check-out" }).click();
  await expect(staff.getByRole("dialog")).toContainText(
    "Check-out can't be before check-in",
  );
});

test("trainer can read attendance but not reports", async ({ browser }) => {
  const trainer = await pageAs(browser, "TRAINER");
  await expect(trainer.getByRole("link", { name: "Reports" })).toHaveCount(0);
  await trainer.getByRole("link", { name: "Attendance", exact: true }).click();
  await expect(
    trainer.getByRole("heading", { name: "Attendance", exact: true }),
  ).toBeVisible();
  await expect(
    trainer.getByRole("button", { name: /Set check-out/ }),
  ).toHaveCount(0);

  await trainer.goto("/reports");
  await expect(trainer.getByRole("heading", { name: /403/ })).toBeVisible();
  const csv = await trainer.request.get(
    `/api/reports/attendance.csv?from=${gymToday()}&to=${gymToday()}`,
  );
  expect(csv.status()).toBe(403);
  const patch = await trainer.request.patch("/api/attendance/x", {
    data: { checkOutAt: "2026-12-01T10:00" },
  });
  expect(patch.status()).toBe(403);
});
