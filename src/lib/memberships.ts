// Membership date rules. Pure: callers pass `now` and the gym's time zone.
// A "day" is a YYYY-MM-DD string in gym time; stored dates are that day's midnight in gym time (UTC instant).

export const GYM_TZ = process.env.GYM_TIMEZONE ?? "Asia/Manila";
export const MAX_FREEZE_DAYS = 365;

export const formatDay = (date: Date) =>
  date.toLocaleDateString("en-PH", {
    timeZone: GYM_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const formatDateTime = (date: Date) =>
  date.toLocaleString("en-PH", {
    timeZone: GYM_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
/** The last day a membership covers (its endDate is the midnight after). */
export const formatLastDay = (end: Date) =>
  formatDay(new Date(end.getTime() - 1));

const dayFormat = (tz: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

/** The gym-time calendar day an instant falls on. */
export const toDay = (date: Date, tz: string) => dayFormat(tz).format(date);

const utcMidnight = (day: string) => Date.parse(`${day}T00:00:00Z`);

export function addDays(day: string, n: number) {
  return new Date(utcMidnight(day) + n * 86_400_000).toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((utcMidnight(to) - utcMidnight(from)) / 86_400_000);

/** Midnight at the start of `day` in `tz`, as a UTC instant. Handles DST zones too. */
export const dayStart = (day: string, tz: string) =>
  localToUtc(`${day}T00:00`, tz);

/** A wall-clock time in `tz` ("YYYY-MM-DDTHH:mm", as a datetime-local input gives it) as a UTC instant. */
export function localToUtc(local: string, tz: string) {
  const offset = (at: number) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
      })
        .formatToParts(at)
        .map((x) => [x.type, Number(x.value)]),
    );
    return (
      Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at
    );
  };
  const guess = Date.parse(`${local}:00Z`);
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}

/** An instant as a wall-clock "YYYY-MM-DDTHH:mm" in `tz`, for a datetime-local input. */
export const toLocalInput = (date: Date, tz: string) =>
  `${toDay(date, tz)}T${date.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`;

/** Moves an instant stored as a day's midnight by `n` gym days. */
export const shiftDays = (date: Date, n: number, tz: string) =>
  dayStart(addDays(toDay(date, tz), n), tz);

export function membershipPeriod(
  startDay: string,
  durationDays: number,
  tz: string,
) {
  return {
    startDate: dayStart(startDay, tz),
    endDate: dayStart(addDays(startDay, durationDays), tz),
  };
}

/** A renewal starts when the current membership ends, or today if it already has. */
export function renewalStartDay(
  current: { endDate: Date },
  now: Date,
  tz: string,
) {
  const end = toDay(current.endDate, tz);
  const today = toDay(now, tz);
  return end > today ? end : today;
}

type Dated = {
  startDate: Date;
  endDate: Date;
  status: string;
  frozenUntil: Date | null;
};

export type MembershipState =
  "UPCOMING" | "ACTIVE" | "FROZEN" | "EXPIRED" | "CANCELLED";

/** What a membership is right now. Stored status alone can be stale (nothing flips it at midnight). */
export function membershipState(m: Dated, now: Date): MembershipState {
  if (m.status === "CANCELLED") return "CANCELLED";
  if (m.status === "EXPIRED" || m.endDate <= now) return "EXPIRED";
  if (m.startDate > now) return "UPCOMING";
  if (m.status === "FROZEN" && m.frozenUntil && m.frozenUntil > now)
    return "FROZEN";
  return "ACTIVE";
}

/** Not ended and not cancelled: counts toward "one current plus one queued renewal". */
export const isOpen = (m: Dated, now: Date) =>
  ["UPCOMING", "ACTIVE", "FROZEN"].includes(membershipState(m, now));

/** Days a freeze from today until `untilDay` adds to the end date, or an error. */
export function freezeDays(
  now: Date,
  untilDay: string,
  tz: string,
): { error: string } | { days: number } {
  const days = daysBetween(toDay(now, tz), untilDay);
  if (days < 1) return { error: "Pick a day after today" };
  if (days > MAX_FREEZE_DAYS)
    return { error: `Freeze for at most ${MAX_FREEZE_DAYS} days` };
  return { days };
}

/** Freeze days not used yet, which an early unfreeze takes back off the end date. */
export function unusedFreezeDays(now: Date, frozenUntil: Date, tz: string) {
  return Math.max(0, daysBetween(toDay(now, tz), toDay(frozenUntil, tz)));
}
