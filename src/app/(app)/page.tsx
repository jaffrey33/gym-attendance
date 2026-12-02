import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/dal";
import {
  addDays,
  dayStart,
  formatLastDay,
  GYM_TZ,
  toDay,
} from "@/lib/memberships";
import { fullName } from "@/lib/members";
import { dayRange } from "@/lib/reports";
import { AttendanceResult } from "./attendance/attendance-result";

const time = (d: Date) =>
  d.toLocaleTimeString("en-PH", {
    timeZone: GYM_TZ,
    hour: "numeric",
    minute: "2-digit",
  });

export default async function DashboardPage() {
  await requireUser();
  const now = new Date();
  const today = toDay(now, GYM_TZ);
  const { start, end } = dayRange(today, today, GYM_TZ);
  const live = { in: ["ACTIVE" as const, "FROZEN" as const] };

  const [byResult, recent, running, ending] = await Promise.all([
    db.attendance.groupBy({
      by: ["result"],
      where: { checkInAt: { gte: start, lt: end } },
      _count: true,
    }),
    db.attendance.findMany({
      where: { checkInAt: { gte: start, lt: end } },
      orderBy: { checkInAt: "desc" },
      take: 10,
      include: {
        member: { select: { id: true, firstName: true, lastName: true } },
      },
    }),
    db.member.count({
      where: {
        memberships: {
          some: { status: live, startDate: { lte: now }, endDate: { gt: now } },
        },
      },
    }),
    // Last day falls within the next 7 days (endDate is the midnight after it).
    db.membership.findMany({
      where: {
        status: live,
        endDate: { gt: now, lte: dayStart(addDays(today, 8), GYM_TZ) },
      },
      orderBy: { endDate: "asc" },
      include: {
        plan: { select: { name: true } },
        member: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            memberships: {
              where: { status: live },
              select: { startDate: true },
            },
          },
        },
      },
    }),
  ]);

  const count = (r: "GRANTED" | "DENIED") =>
    byResult.find((x) => x.result === r)?._count ?? 0;
  // No renewal queued: nothing else for this member starts when this one ends.
  const toRemind = ending.filter(
    (m) => !m.member.memberships.some((x) => x.startDate >= m.endDate),
  );

  return (
    <div className="grid gap-10">
      <h1 className="text-4xl font-semibold">Dashboard</h1>

      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
        {[
          { label: "Checked in today", value: count("GRANTED") },
          { label: "Refused today", value: count("DENIED") },
          { label: "Members with a running membership", value: running },
        ].map((s) => (
          <div key={s.label} className="grid gap-1 bg-card p-5">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="font-heading text-5xl font-semibold">
              {s.value.toLocaleString("en-PH")}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="recent-heading" className="grid gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="recent-heading"
            className="font-heading text-2xl font-semibold"
          >
            Latest check-ins today
          </h2>
          <Link
            href="/attendance"
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            Full attendance log
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-muted-foreground">No check-ins yet today.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>{time(a.checkInAt)}</TableCell>
                  <TableCell>
                    {a.member ? (
                      <Link
                        href={`/members/${a.member.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {fullName(a.member)}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">
                        Unknown code {a.scannedCode}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <AttendanceResult
                      result={a.result}
                      denyReason={a.denyReason}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <section aria-labelledby="ending-heading" className="grid gap-3">
        <h2 id="ending-heading" className="font-heading text-2xl font-semibold">
          Ending in the next 7 days
        </h2>
        {toRemind.length === 0 ? (
          <p className="text-muted-foreground">
            No memberships end in the next 7 days without a renewal.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Last day</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {toRemind.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <Link
                      href={`/members/${m.member.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {fullName(m.member)}
                    </Link>
                  </TableCell>
                  <TableCell>{m.plan.name}</TableCell>
                  <TableCell>{formatLastDay(m.endDate)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
