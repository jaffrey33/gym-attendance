import { apiUser, parseBody } from "@/lib/api";
import { type DenyReason, evaluateCheckIn } from "@/lib/checkin";
import { db } from "@/lib/db";
import { withMemberLock } from "@/lib/membership-db";
import {
  daysBetween,
  formatDay,
  formatLastDay,
  GYM_TZ,
  toDay,
} from "@/lib/memberships";
import { fullName } from "@/lib/members";
import { checkInSchema } from "@/lib/schemas";
import { signedPhotoUrl } from "@/lib/storage";

const COOLDOWN_MINUTES = Number(process.env.CHECKIN_COOLDOWN_MINUTES ?? 60);
const SEE_DESK = "Please see the front desk.";

/** Check a member in by code (QR) or id (MANUAL). Every attempt is logged, granted or not. */
export async function POST(req: Request) {
  const user = await apiUser("ADMIN", "STAFF", "TRAINER");
  if (user instanceof Response) return user;
  const data = await parseBody(req, checkInSchema);
  if (data instanceof Response) return data;
  const code = "code" in data ? data.code : null;
  const method = code ? "QR" : "MANUAL";
  const now = new Date();

  const found = await db.member.findUnique({
    where: "code" in data ? { memberCode: data.code } : { id: data.memberId },
    select: { id: true, firstName: true, lastName: true, photoPath: true },
  });
  if (!found) {
    await db.attendance.create({
      data: {
        scannedCode: code,
        method,
        result: "DENIED",
        denyReason: "NOT_FOUND",
        recordedById: user.id,
        checkInAt: now,
      },
    });
    return Response.json({
      result: "DENIED",
      denyReason: "NOT_FOUND",
      message: `This code isn't registered. ${SEE_DESK}`,
      member: null,
    });
  }

  // Locked, so two scans at once can't both pass the cooldown or both use the last visit.
  const outcome = await withMemberLock(
    found.id,
    async (tx, member, memberships) => {
      const last = await tx.attendance.findFirst({
        where: { memberId: found.id, result: "GRANTED" },
        orderBy: { checkInAt: "desc" },
        select: { checkInAt: true },
      });
      const decision = evaluateCheckIn({
        member,
        memberships,
        lastGrantedAt: last?.checkInAt ?? null,
        now,
        cooldownMinutes: COOLDOWN_MINUTES,
      });
      await tx.attendance.create({
        data: {
          memberId: found.id,
          scannedCode: code,
          method,
          result: decision.result,
          denyReason: decision.result === "DENIED" ? decision.denyReason : null,
          recordedById: user.id,
          checkInAt: now,
        },
      });
      if (decision.result === "GRANTED") {
        const m = decision.membership;
        const counted = m.visitLimit !== null;
        const thawed = m.status === "FROZEN"; // the freeze has ended; first check-in clears it
        if (counted || thawed) {
          await tx.membership.update({
            where: { id: m.id },
            data: {
              ...(counted && { visitsUsed: { increment: 1 } }),
              ...(thawed && { status: "ACTIVE", frozenUntil: null }),
            },
          });
        }
      }
      return { decision, lastGrantedAt: last?.checkInAt ?? null };
    },
  );
  if (!outcome)
    return Response.json({ error: "Member not found" }, { status: 404 });

  const { decision, lastGrantedAt } = outcome;
  const m = decision.membership;
  const [plan, photoUrl] = await Promise.all([
    m
      ? db.plan.findUnique({ where: { id: m.planId }, select: { name: true } })
      : null,
    found.photoPath ? signedPhotoUrl(found.photoPath) : null,
  ]);

  let remaining: string | null = null;
  if (decision.result === "GRANTED") {
    const daysLeft = daysBetween(toDay(now, GYM_TZ), toDay(m!.endDate, GYM_TZ));
    remaining =
      decision.membership.visitLimit !== null
        ? `${decision.membership.visitLimit - decision.membership.visitsUsed - 1} of ${decision.membership.visitLimit} visits left`
        : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
  }

  return Response.json({
    result: decision.result,
    denyReason: decision.result === "DENIED" ? decision.denyReason : null,
    message:
      decision.result === "GRANTED"
        ? "Welcome in!"
        : denyMessage(decision.denyReason, m, lastGrantedAt),
    member: { name: fullName(found), photoUrl },
    plan: plan?.name ?? null,
    remaining,
  });
}

function denyMessage(
  reason: DenyReason,
  m: { startDate: Date; endDate: Date; frozenUntil: Date | null } | null,
  lastGrantedAt: Date | null,
) {
  switch (reason) {
    case "NOT_FOUND":
      return `This code isn't registered. ${SEE_DESK}`;
    case "BANNED":
      return `This membership can't be used. ${SEE_DESK}`;
    case "NO_MEMBERSHIP":
      return `No active membership. ${SEE_DESK}`;
    case "NOT_STARTED":
      return `Your membership starts on ${formatDay(m!.startDate)}.`;
    case "EXPIRED":
      return `Your membership ended on ${formatLastDay(m!.endDate)}. ${SEE_DESK}`;
    case "FROZEN":
      return `Your membership is frozen until ${formatDay(m!.frozenUntil!)}. ${SEE_DESK}`;
    case "NO_VISITS_LEFT":
      return `All visits in this pack are used. ${SEE_DESK}`;
    case "ALREADY_CHECKED_IN":
      return `You already checked in at ${lastGrantedAt!.toLocaleTimeString(
        "en-PH",
        { timeZone: GYM_TZ, hour: "numeric", minute: "2-digit" },
      )}.`;
  }
}
