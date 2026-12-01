export const ROLES = ["ADMIN", "STAFF", "TRAINER"] as const;
export type Role = (typeof ROLES)[number];

export const isRole = (value: unknown): value is Role =>
  typeof value === "string" && (ROLES as readonly string[]).includes(value);

type Body = {
  userId?: string;
  role?: unknown;
  data?: Record<string, unknown>;
};
type Target = { role: string | null; banned: boolean | null } | null;

/**
 * Rules for Better Auth admin endpoints that change users. Returns an error message, or null if allowed.
 * - a role must be exactly one of ROLES (the admin plugin would also accept "ADMIN,STAFF")
 * - the last active ADMIN can't be demoted, banned or removed
 */
export function userChangeError(
  path: string,
  body: Body,
  target: Target,
  activeAdmins: number,
): string | null {
  const newRole =
    path === "/admin/update-user"
      ? body.data?.role
      : (body.role ?? body.data?.role);
  if (newRole !== undefined && !isRole(newRole)) {
    return `Role must be one of ${ROLES.join(", ")}`;
  }
  if (path === "/admin/create-user") return null;

  const isActiveAdmin = target?.role === "ADMIN" && !target.banned;
  const removesAdmin =
    path === "/admin/ban-user" ||
    path === "/admin/remove-user" ||
    body.data?.banned === true ||
    (newRole !== undefined && newRole !== "ADMIN");
  if (isActiveAdmin && removesAdmin && activeAdmins <= 1) {
    return "Can't demote, deactivate or remove the last active admin";
  }
  return null;
}
