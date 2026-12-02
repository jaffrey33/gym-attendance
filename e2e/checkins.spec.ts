import { type APIRequestContext, expect, test } from "@playwright/test";
import { adminPage, pageAs, unique } from "./helpers";

const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.GYM_TIMEZONE ?? "Asia/Manila",
  }).format(Date.now());

async function created(res: ReturnType<APIRequestContext["post"]>) {
  const r = await res;
  expect(r.status(), await r.text()).toBe(201);
  return (await r.json()) as {
    id: string;
    memberCode: string;
    lastName: string;
  };
}

/** A member with (optionally) a membership on a fresh plan starting today. */
async function memberWith(
  request: APIRequestContext,
  plan: { type: "TIME" | "VISITS"; visitLimit: number | null } | null,
  admin: APIRequestContext,
) {
  const member = await created(
    request.post("/api/members", {
      data: { firstName: "Kai", lastName: `Scan${unique()}`, status: "ACTIVE" },
    }),
  );
  if (plan) {
    const p = await created(
      admin.post("/api/plans", {
        data: {
          name: `E2E ${plan.type} ${unique()}`,
          durationDays: 30,
          priceCents: 0,
          ...plan,
        },
      }),
    );
    await created(
      request.post(`/api/members/${member.id}/memberships`, {
        data: { planId: p.id, startDay: today() },
      }),
    );
  }
  return member;
}

test("kiosk checks a member in by code, then refuses a repeat", async ({
  browser,
}) => {
  const admin = (await adminPage(browser)).request;
  const staff = await pageAs(browser, "STAFF");
  const member = await memberWith(
    staff.request,
    { type: "TIME", visitLimit: null },
    admin,
  );

  await staff.getByRole("link", { name: "Kiosk" }).click();
  const code = staff.getByLabel("Member code");
  await code.fill(member.memberCode.toLowerCase()); // typed codes are case-insensitive
  await code.press("Enter");
  const result = staff.getByRole("status");
  await expect(result).toContainText("Checked in");
  await expect(result).toContainText(`Kai ${member.lastName}`);
  await expect(result).toContainText("30 days left");

  // The scanner's next code works without touching the screen.
  await code.fill(member.memberCode);
  await code.press("Enter");
  await expect(result).toContainText("Not checked in");
  await expect(result).toContainText("You already checked in at");

  await code.fill("ZZZZ9999");
  await code.press("Enter");
  await expect(result).toContainText("This code isn't registered");

  await result.click();
  await expect(result).toHaveCount(0);

  // Every attempt is logged on the member's page.
  await staff.goto(`/members/${member.id}`);
  const history = staff.getByRole("region", { name: "Recent check-ins" });
  await expect(history.getByText("Checked in", { exact: true })).toHaveCount(1);
  await expect(history).toContainText("Denied: Already checked in");
});

test("check-in rules: visit packs count down, no membership is refused", async ({
  browser,
}) => {
  const admin = (await adminPage(browser)).request;
  const staff = await pageAs(browser, "STAFF");

  const pack = await memberWith(
    staff.request,
    { type: "VISITS", visitLimit: 2 },
    admin,
  );
  const granted = await staff.request.post("/api/checkins", {
    data: { code: pack.memberCode },
  });
  expect(await granted.json()).toMatchObject({
    result: "GRANTED",
    remaining: "1 of 2 visits left",
  });
  await staff.goto(`/members/${pack.id}`);
  await expect(
    staff.getByRole("region", { name: "Membership", exact: true }),
  ).toContainText("1 of 2 visits left");

  const none = await memberWith(staff.request, null, admin);
  const denied = await staff.request.post("/api/checkins", {
    data: { memberId: none.id },
  });
  expect(await denied.json()).toMatchObject({
    result: "DENIED",
    denyReason: "NO_MEMBERSHIP",
  });

  const bad = await staff.request.post("/api/checkins", { data: {} });
  expect(bad.status()).toBe(400);
});

test("trainer checks a member in by name at the kiosk", async ({ browser }) => {
  const admin = (await adminPage(browser)).request;
  const staff = await pageAs(browser, "STAFF");
  const member = await memberWith(
    staff.request,
    { type: "TIME", visitLimit: null },
    admin,
  );

  const trainer = await pageAs(browser, "TRAINER");
  await trainer.goto("/kiosk");
  await trainer.getByRole("tab", { name: "Find by name" }).click();
  await trainer.getByLabel("Search members").fill(member.lastName);
  await trainer
    .getByRole("button", { name: `Check in Kai ${member.lastName}` })
    .click();
  await expect(trainer.getByRole("status")).toContainText("Checked in");
});

test("check-in API rejects signed-out callers", async ({ request }) => {
  const res = await request.post("/api/checkins", { data: { code: "X" } });
  expect(res.status()).toBe(401);
});
