import { apiUser, fail, parseBody } from "@/lib/api";
import { db } from "@/lib/db";
import { shiftUpcoming, withMemberLock } from "@/lib/membership-db";
import {
  dayStart,
  freezeDays,
  GYM_TZ,
  membershipState,
  shiftDays,
} from "@/lib/memberships";
import { freezeSchema } from "@/lib/schemas";

/** Freeze from today until a day; the end date (and any queued renewal) moves later by the same days. */
export async function POST(
  req: Request,
  ctx: RouteContext<"/api/memberships/[id]/freeze">,
) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  const data = await parseBody(req, freezeSchema);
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
    async (tx, _, memberships) => {
      const m = memberships.find((x) => x.id === id);
      if (!m || membershipState(m, now) !== "ACTIVE")
        return fail(409, "Only a running membership can be frozen");
      const freeze = freezeDays(now, data.until, GYM_TZ);
      if ("error" in freeze)
        return fail(400, "Invalid input", { until: [freeze.error] });
      const updated = await tx.membership.update({
        where: { id },
        data: {
          status: "FROZEN",
          frozenUntil: dayStart(data.until, GYM_TZ),
          endDate: shiftDays(m.endDate, freeze.days, GYM_TZ),
        },
      });
      await shiftUpcoming(tx, memberships, freeze.days, now);
      return Response.json(updated);
    },
  );
  return res ?? fail(404, "Member not found");
}
