import { test as setup } from "@playwright/test";
import { ADMIN_STATE, admin, signIn } from "./helpers";

// Sign the admin in once; tests reuse the session (sign-in is rate limited in production builds).
setup("sign in admin", async ({ page }) => {
  await signIn(page, admin.email, admin.password);
  await page.context().storageState({ path: ADMIN_STATE });
});
