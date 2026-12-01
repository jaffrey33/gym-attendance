import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { db } from "@/lib/db";
import { userChangeError } from "@/lib/roles";

const GUARDED_PATHS = new Set([
  "/admin/create-user",
  "/admin/set-role",
  "/admin/update-user",
  "/admin/ban-user",
  "/admin/remove-user",
]);

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: { enabled: true, disableSignUp: true },
  plugins: [
    admin({
      // Only ADMIN gets the plugin's user-management permissions; app permissions live in dal.ts.
      roles: { ADMIN: adminAc, STAFF: userAc, TRAINER: userAc },
      adminRoles: ["ADMIN"],
      defaultRole: "STAFF",
    }),
  ],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!GUARDED_PATHS.has(ctx.path)) return;
      const userId = ctx.body?.userId;
      // shortcut: count-then-write isn't atomic; two admins demoting each other at the same instant could both pass. Fine for one gym's handful of admins.
      const [target, activeAdmins] = await Promise.all([
        userId
          ? db.user.findUnique({
              where: { id: userId },
              select: { role: true, banned: true },
            })
          : null,
        db.user.count({ where: { role: "ADMIN", NOT: { banned: true } } }),
      ]);
      const error = userChangeError(
        ctx.path,
        ctx.body ?? {},
        target,
        activeAdmins,
      );
      if (error) throw new APIError("BAD_REQUEST", { message: error });
    }),
  },
});

export type Session = typeof auth.$Infer.Session;
