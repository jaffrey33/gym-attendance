import { apiUser, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { shiftUpcoming, withMemberLock } from "@/lib/membership-db";
import { GYM_TZ, shiftDays, unusedFreezeDays } from "@/lib/memberships";

/** End a freeze early; the freeze days not used come back off the end date (and any queued renewal). */
export async function POST(
  _req: Request,
  ctx: RouteContext<"/api/memberships/[id]/unfreeze">,
) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  const target = await db.membership.findUnique({
    where: { id },
    select: { memberId: true },
  });
  if (!target) return fail(404, "Membership not found");
  const now = new Date();

  const res = await withMemberLock(
    target.memberId,
    async (tx, _, memberships) => {
      const m = memberships.find((x) => x.id === id);
      if (m?.status !== "FROZEN")
        return fail(409, "This membership isn't frozen");
      const unused = m.frozenUntil
        ? unusedFreezeDays(now, m.frozenUntil, GYM_TZ)
        : 0;
      const updated = await tx.membership.update({
        where: { id },
        data: {
          status: "ACTIVE",
          frozenUntil: null,
          endDate: shiftDays(m.endDate, -unused, GYM_TZ),
        },
      });
      await shiftUpcoming(tx, memberships, -unused, now);
      return Response.json(updated);
    },
  );
  return res ?? fail(404, "Member not found");
}
