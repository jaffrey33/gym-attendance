import { apiUser, fail, parseBody } from "@/lib/api";
import { db } from "@/lib/db";
import { withMemberLock } from "@/lib/membership-db";
import {
  GYM_TZ,
  isOpen,
  membershipPeriod,
  renewalStartDay,
} from "@/lib/memberships";
import { renewSchema } from "@/lib/schemas";

/** Queue the next membership after this one (or start it today if this one ended). */
export async function POST(
  req: Request,
  ctx: RouteContext<"/api/memberships/[id]/renew">,
) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  const data = await parseBody(req, renewSchema);
  if (data instanceof Response) return data;
  const { id } = await ctx.params;
  const target = await db.membership.findUnique({
    where: { id },
    select: { memberId: true },
  });
  if (!target) return fail(404, "Membership not found");
  const now = new Date();

  const res = await withMemberLock(
    target.memberId,
    async (tx, member, memberships) => {
      const latest = memberships[0];
      if (latest?.id !== id)
        return fail(409, "Only the latest membership can be renewed");
      if (member.status === "BANNED")
        return fail(409, "Banned members can't get a membership");
      if (memberships.filter((m) => isOpen(m, now)).length >= 2)
        return fail(409, "A renewal is already waiting");
      const plan = await tx.plan.findFirst({
        where: { id: data.planId, archived: false },
      });
      if (!plan)
        return fail(400, "Invalid input", { planId: ["Pick an active plan"] });
      const created = await tx.membership.create({
        data: {
          memberId: target.memberId,
          planId: plan.id,
          visitLimit: plan.visitLimit,
          ...membershipPeriod(
            renewalStartDay(latest, now, GYM_TZ),
            plan.durationDays,
            GYM_TZ,
          ),
        },
      });
      return Response.json(created, { status: 201 });
    },
  );
  return res ?? fail(404, "Member not found");
}
