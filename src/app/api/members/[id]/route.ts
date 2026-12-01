import { apiUser, fail, parseBody } from "@/lib/api";
import { db } from "@/lib/db";
import { canChangeStatus } from "@/lib/members";
import type { Role } from "@/lib/roles";
import { memberSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  ctx: RouteContext<"/api/members/[id]">,
) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  const data = await parseBody(req, memberSchema);
  if (data instanceof Response) return data;
  const { id } = await ctx.params;

  const existing = await db.member.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!existing) return fail(404, "Member not found");
  if (!canChangeStatus(user.role as Role, existing.status, data.status)) {
    return fail(403, "Only an admin can ban or unban members");
  }
  if (
    data.email &&
    (await db.member.findFirst({ where: { email: data.email, NOT: { id } } }))
  ) {
    return fail(400, "Invalid input", {
      email: ["Another member has this email"],
    });
  }
  return Response.json(await db.member.update({ where: { id }, data }));
}
