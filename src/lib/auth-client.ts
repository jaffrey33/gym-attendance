import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";

export const authClient = createAuthClient({
  plugins: [
    adminClient({ roles: { ADMIN: adminAc, STAFF: userAc, TRAINER: userAc } }),
  ],
});
