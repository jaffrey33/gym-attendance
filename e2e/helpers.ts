import {
  type APIRequestContext,
  expect,
  type Browser,
  type Page,
} from "@playwright/test";

export const admin = {
  email: process.env.SEED_ADMIN_EMAIL!,
  password: process.env.SEED_ADMIN_PASSWORD!,
};
export const ADMIN_STATE = "playwright/.auth/admin.json";

export const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

export async function signedInPage(
  browser: Browser,
  email: string,
  password: string,
) {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email, password);
  return page;
}

/** A page signed in as the seeded admin (session saved by auth.setup.ts). */
export async function adminPage(browser: Browser) {
  const page = await (
    await browser.newContext({ storageState: ADMIN_STATE })
  ).newPage();
  await page.goto("/");
  return page;
}

const authPost = (page: Page, path: string, data: object) =>
  page.request.post(`/api/auth/admin/${path}`, {
    data,
    headers: { origin: new URL(page.url()).origin },
  });

/** Creates a staff user through Better Auth's admin API, using the admin page's session. */
export async function createUser(admin: Page, role: "STAFF" | "TRAINER") {
  const user = {
    email: `${role.toLowerCase()}-${unique()}@gym.test`,
    password: "test-pass-123",
  };
  const res = await authPost(admin, "create-user", {
    ...user,
    name: `E2E ${role}`,
    role,
  });
  expect(res.ok(), await res.text()).toBe(true);
  return {
    ...user,
    id: ((await res.json()) as { user: { id: string } }).user.id,
  };
}

/** A page acting as a new user of `role`, via admin impersonation (no rate-limited sign-in). */
export async function pageAs(browser: Browser, role: "STAFF" | "TRAINER") {
  const user = await createUser(await adminPage(browser), role);
  const page = await adminPage(browser);
  const res = await authPost(page, "impersonate-user", { userId: user.id });
  expect(res.ok(), await res.text()).toBe(true);
  await page.goto("/");
  await expect(page.getByText(`(${role})`)).toBeVisible();
  return page;
}

/** Today in gym time, as YYYY-MM-DD. */
export const gymToday = () =>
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
export async function memberWith(
  request: APIRequestContext,
  plan: {
    type: "TIME" | "VISITS";
    visitLimit: number | null;
    durationDays?: number;
  } | null,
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
        data: { planId: p.id, startDay: gymToday() },
      }),
    );
  }
  return member;
}
