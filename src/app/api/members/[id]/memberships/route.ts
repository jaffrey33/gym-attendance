import { apiUser, fail, parseBody } from "@/lib/api";
import { withMemberLock } from "@/lib/membership-db";
import { GYM_TZ, isOpen, membershipPeriod } from "@/lib/memberships";
import { assignSchema } from "@/lib/schemas";

/** Assign a first (or new, after the last one ended) membership. */
export async function POST(
  req: Request,
  ctx: RouteContext<"/api/members/[id]/memberships">,
) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  const data = await parseBody(req, assignSchema);
  if (data instanceof Response) return data;
  const { id } = await ctx.params;
  const now = new Date();

  const res = await withMemberLock(id, async (tx, member, memberships) => {
    if (member.status === "BANNED")
      return fail(409, "Banned members can't get a membership");
    if (memberships.some((m) => isOpen(m, now)))
      return fail(
        409,
        "This member already has a membership. Renew it instead.",
      );
    const plan = await tx.plan.findFirst({
      where: { id: data.planId, archived: false },
    });
    if (!plan)
      return fail(400, "Invalid input", { planId: ["Pick an active plan"] });
    const created = await tx.membership.create({
      data: {
        memberId: id,
        planId: plan.id,
        visitLimit: plan.visitLimit,
        ...membershipPeriod(data.startDay, plan.durationDays, GYM_TZ),
      },
    });
    return Response.json(created, { status: 201 });
  });
  return res ?? fail(404, "Member not found");
}
