import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/memberships";
import { AttendanceResult } from "../../attendance/attendance-result";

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
                <TableCell>{formatDateTime(a.checkInAt)}</TableCell>
                <TableCell>
                  <AttendanceResult
                    result={a.result}
                    denyReason={a.denyReason}
                  />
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
