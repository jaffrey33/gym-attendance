import { expect, test } from "@playwright/test";
import { adminPage, pageAs, unique } from "./helpers";

// Gym-time calendar day `n` days from now, as the date input expects it.
const gymDay = (n: number) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.GYM_TIMEZONE ?? "Asia/Manila",
  }).format(Date.now() + n * 86_400_000);

test("staff assigns, renews, freezes and unfreezes a membership", async ({
  browser,
}) => {
  const admin = await adminPage(browser);
  const planName = `E2E Month ${unique()}`;
  const planRes = await admin.request.post("/api/plans", {
    data: {
      name: planName,
      type: "TIME",
      durationDays: 30,
      visitLimit: null,
      priceCents: 150000,
    },
  });
  expect(planRes.status()).toBe(201);
  const plan = await planRes.json();

  const staff = await pageAs(browser, "STAFF");
  const memberRes = await staff.request.post("/api/members", {
    data: { firstName: "Mia", lastName: `Ren${unique()}`, status: "ACTIVE" },
  });
  expect(memberRes.status()).toBe(201);
  const member = await memberRes.json();
  await staff.goto(`/members/${member.id}`);
  const section = staff.getByRole("region", {
    name: "Membership",
    exact: true,
  });

  // Assign
  await section.getByRole("button", { name: "Assign membership" }).click();
  const dialog = staff.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Plan" }).click();
  await staff.getByRole("option", { name: planName }).click();
  await expect(dialog.getByLabel("Start day")).toHaveValue(gymDay(0));
  await dialog.getByRole("button", { name: "Assign" }).click();
  await expect(section).toContainText("30 days left");
  await expect(
    section.getByRole("button", { name: "Assign membership" }),
  ).toHaveCount(0);

  // A second assignment is refused by the server, not just hidden.
  const again = await staff.request.post(
    `/api/members/${member.id}/memberships`,
    { data: { planId: plan.id, startDay: gymDay(0) } },
  );
  expect(again.status()).toBe(409);

  // Renew: queued after the current one; only one renewal may wait.
  await section.getByRole("button", { name: "Renew" }).click();
  await dialog.getByRole("button", { name: "Renew" }).click();
  await expect(section).toContainText(`Renewal waiting: ${planName}`);
  await expect(section.getByRole("button", { name: "Renew" })).toHaveCount(0);

  // Freeze for 7 days: the end date moves 7 days later.
  await section.getByRole("button", { name: "Freeze", exact: true }).click();
  await dialog.getByLabel("Frozen until").fill(gymDay(7));
  await dialog.getByRole("button", { name: "Freeze" }).click();
  await expect(section).toContainText("Frozen until");
  await expect(section).toContainText("37 days left");

  // Unfreeze the same day: all 7 days come back off.
  await section.getByRole("button", { name: "Unfreeze" }).click();
  await expect(section).toContainText("30 days left");
  await expect(section).not.toContainText("Frozen until");
});

test("trainer sees memberships but can't change them", async ({ browser }) => {
  const staff = await pageAs(browser, "STAFF");
  const member = await (
    await staff.request.post("/api/members", {
      data: { firstName: "Tom", lastName: `Ro${unique()}`, status: "ACTIVE" },
    })
  ).json();

  const trainer = await pageAs(browser, "TRAINER");
  await trainer.goto(`/members/${member.id}`);
  const section = trainer.getByRole("region", {
    name: "Membership",
    exact: true,
  });
  await expect(section).toContainText("No membership yet.");
  await expect(section.getByRole("button")).toHaveCount(0);
  const res = await trainer.request.post(
    `/api/members/${member.id}/memberships`,
    { data: { planId: "x", startDay: gymDay(0) } },
  );
  expect(res.status()).toBe(403);
});
