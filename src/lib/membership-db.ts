import "server-only";
import type { Membership, Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { GYM_TZ, membershipState, shiftDays } from "@/lib/memberships";

type Tx = Prisma.TransactionClient;

/**
 * Runs `fn` with the member's row locked, so two desks can't both pass a rule check and write.
 * `memberships` excludes cancelled ones, newest end date first. Returns null if the member is missing.
 */
export function withMemberLock<T>(
  memberId: string,
  fn: (
    tx: Tx,
    member: { id: string; status: string },
    memberships: Membership[],
  ) => Promise<T>,
) {
  return db.$transaction(async (tx) => {
    const [member] = await tx.$queryRaw<{ id: string; status: string }[]>`
      SELECT id, status::text FROM "Member" WHERE id = ${memberId} FOR UPDATE`;
    if (!member) return null;
    const memberships = await tx.membership.findMany({
      where: { memberId, status: { not: "CANCELLED" } },
      orderBy: { endDate: "desc" },
    });
    return fn(tx, member, memberships);
  });
}

/** A queued renewal moves with the membership before it when a freeze changes that one's end. */
export async function shiftUpcoming(
  tx: Tx,
  memberships: Membership[],
  days: number,
  now: Date,
) {
  if (days === 0) return;
  for (const m of memberships.filter(
    (x) => membershipState(x, now) === "UPCOMING",
  )) {
    await tx.membership.update({
      where: { id: m.id },
      data: {
        startDate: shiftDays(m.startDate, days, GYM_TZ),
        endDate: shiftDays(m.endDate, days, GYM_TZ),
      },
    });
  }
}
