// The check-in rules, in one pure function. Callers pass `now`; nothing here touches the database.

export const DENY_REASONS = [
  "NOT_FOUND",
  "BANNED",
  "NO_MEMBERSHIP",
  "NOT_STARTED",
  "EXPIRED",
  "FROZEN",
  "NO_VISITS_LEFT",
  "ALREADY_CHECKED_IN",
] as const;
export type DenyReason = (typeof DENY_REASONS)[number];

export type CheckInMembership = {
  startDate: Date;
  endDate: Date;
  status: string;
  frozenUntil: Date | null;
  visitLimit: number | null;
  visitsUsed: number;
};

export type CheckInInput<M extends CheckInMembership> = {
  member: { status: string } | null;
  memberships: M[];
  lastGrantedAt: Date | null;
  now: Date;
  cooldownMinutes: number;
};

export type CheckInDecision<M> =
  | { result: "GRANTED"; membership: M }
  | { result: "DENIED"; denyReason: DenyReason; membership: M | null };

/** Checks the rules in the order PLAN.md lists them and returns the first that fails. */
export function evaluateCheckIn<M extends CheckInMembership>({
  member,
  memberships,
  lastGrantedAt,
  now,
  cooldownMinutes,
}: CheckInInput<M>): CheckInDecision<M> {
  const deny = (denyReason: DenyReason, membership: M | null = null) =>
    ({ result: "DENIED", denyReason, membership }) as const;

  if (!member) return deny("NOT_FOUND");
  if (member.status === "BANNED") return deny("BANNED");

  const live = memberships.filter(
    (m) => m.status === "ACTIVE" || m.status === "FROZEN",
  );
  if (live.length === 0) return deny("NO_MEMBERSHIP");

  const current = live.find((m) => m.startDate <= now && now < m.endDate);
  if (!current) {
    const upcoming = live
      .filter((m) => m.startDate > now)
      .sort((a, b) => +a.startDate - +b.startDate)[0];
    if (upcoming) return deny("NOT_STARTED", upcoming);
    const last = live.sort((a, b) => +b.endDate - +a.endDate)[0];
    return deny("EXPIRED", last);
  }

  if (
    current.status === "FROZEN" &&
    current.frozenUntil &&
    current.frozenUntil > now
  )
    return deny("FROZEN", current);
  if (current.visitLimit !== null && current.visitsUsed >= current.visitLimit)
    return deny("NO_VISITS_LEFT", current);
  if (
    lastGrantedAt &&
    now.getTime() - lastGrantedAt.getTime() < cooldownMinutes * 60_000
  )
    return deny("ALREADY_CHECKED_IN", current);

  return { result: "GRANTED", membership: current };
}
