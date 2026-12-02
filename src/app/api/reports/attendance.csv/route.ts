import { z } from "zod";
import { apiUser, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { GYM_TZ } from "@/lib/memberships";
import { fullName } from "@/lib/members";
import { dayRange, toCsv } from "@/lib/reports";
import { rangeSchema } from "@/lib/schemas";

/** One row per successful check-in in the range, the same set the report counts. */
export async function GET(req: Request) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  const range = rangeSchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  if (!range.success) {
    return fail(400, "Invalid input", z.flattenError(range.error).fieldErrors);
  }
  const { from, to } = range.data;
  const { start, end } = dayRange(from, to, GYM_TZ);

  // shortcut: builds the whole file in memory (fine for a year of one gym), stream it if exports get huge.
  const rows = await db.attendance.findMany({
    where: { result: "GRANTED", checkInAt: { gte: start, lt: end } },
    orderBy: { checkInAt: "asc" },
    include: {
      member: { select: { memberCode: true, firstName: true, lastName: true } },
      recordedBy: { select: { name: true } },
    },
  });
  const local = (d: Date) =>
    d.toLocaleString("sv-SE", { timeZone: GYM_TZ }).slice(0, 16); // YYYY-MM-DD HH:mm

  const csv = toCsv([
    [
      "checked_in_utc",
      `checked_in_local (${GYM_TZ})`,
      "member_code",
      "member_name",
      "method",
      "recorded_by",
    ],
    ...rows.map((a) => [
      a.checkInAt.toISOString(),
      local(a.checkInAt),
      a.member?.memberCode ?? null,
      a.member ? fullName(a.member) : null,
      a.method === "QR" ? "code" : "name search",
      a.recordedBy.name,
    ]),
  ]);

  // The BOM makes Excel read names like "Peña" as UTF-8.
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
