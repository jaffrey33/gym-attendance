import "server-only";
import { db } from "@/lib/db";
import { GYM_TZ } from "@/lib/memberships";

// Grouping happens in Postgres, in gym time, so a 23:30 check-in lands on the right day.

/** Granted check-ins per gym day (YYYY-MM-DD) or month (YYYY-MM). Missing periods are absent. */
export function checkInsBy(groupBy: "day" | "month", start: Date, end: Date) {
  const format = groupBy === "day" ? "YYYY-MM-DD" : "YYYY-MM";
  return db.$queryRaw<{ key: string; n: number }[]>`
    SELECT to_char("checkInAt" AT TIME ZONE ${GYM_TZ}, ${format}) AS key,
           count(*)::int AS n
    FROM "Attendance"
    WHERE result = 'GRANTED' AND "checkInAt" >= ${start} AND "checkInAt" < ${end}
    GROUP BY 1`;
}

/** Granted check-ins per hour of day (0–23, gym time). Missing hours are absent. */
export function checkInsByHour(start: Date, end: Date) {
  return db.$queryRaw<{ hour: number; n: number }[]>`
    SELECT extract(hour FROM "checkInAt" AT TIME ZONE ${GYM_TZ})::int AS hour,
           count(*)::int AS n
    FROM "Attendance"
    WHERE result = 'GRANTED' AND "checkInAt" >= ${start} AND "checkInAt" < ${end}
    GROUP BY 1`;
}
