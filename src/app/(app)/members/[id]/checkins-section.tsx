import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DenyReason } from "@/lib/checkin";
import { db } from "@/lib/db";
import { GYM_TZ } from "@/lib/memberships";

const REASON: Record<DenyReason, string> = {
  NOT_FOUND: "Unknown code",
  BANNED: "Banned",
  NO_MEMBERSHIP: "No membership",
  NOT_STARTED: "Not started yet",
  EXPIRED: "Expired",
  FROZEN: "Frozen",
  NO_VISITS_LEFT: "No visits left",
  ALREADY_CHECKED_IN: "Already checked in",
};

const when = (d: Date) =>
  d.toLocaleString("en-PH", {
    timeZone: GYM_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export async function CheckInsSection({ memberId }: { memberId: string }) {
  const rows = await db.attendance.findMany({
    where: { memberId },
    orderBy: { checkInAt: "desc" },
    take: 20,
    include: { recordedBy: { select: { name: true } } },
  });

  return (
    <section aria-labelledby="checkins-heading" className="grid gap-4">
      <h2 id="checkins-heading" className="font-heading text-2xl font-semibold">
        Recent check-ins
      </h2>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">No check-ins yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Result</TableHead>
              <TableHead>How</TableHead>
              <TableHead>Recorded by</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => (
              <TableRow key={a.id}>
                <TableCell>{when(a.checkInAt)}</TableCell>
                <TableCell>
                  {a.result === "GRANTED" ? (
                    <Badge className="rounded-sm bg-plate-green text-white">
                      Checked in
                    </Badge>
                  ) : (
                    <span className="text-destructive">
                      Denied: {REASON[a.denyReason!]}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  {a.method === "QR" ? "Code" : "Name search"}
                </TableCell>
                <TableCell>{a.recordedBy.name}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
