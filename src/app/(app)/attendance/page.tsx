import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { formatDateTime, GYM_TZ, toLocalInput } from "@/lib/memberships";
import { fullName } from "@/lib/members";
import { dayRange } from "@/lib/reports";
import { AttendanceResult } from "./attendance-result";
import { CheckOutButton } from "./check-out-button";
import { readRange } from "./range";

const PAGE_SIZE = 50;
const RESULTS = [
  { value: "ALL", label: "All results" },
  { value: "GRANTED", label: "Checked in" },
  { value: "DENIED", label: "Denied" },
];

export default async function AttendancePage({
  searchParams,
}: PageProps<"/attendance">) {
  const user = await requireUser();
  const params = await searchParams;
  const { from, to, error } = readRange(params, 1);
  const result = (["GRANTED", "DENIED"] as const).find(
    (r) => r === params.result,
  );
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const { start, end } = dayRange(from, to, GYM_TZ);
  const where = { checkInAt: { gte: start, lt: end }, result };

  const [rows, total] = await Promise.all([
    db.attendance.findMany({
      where,
      orderBy: { checkInAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        member: { select: { id: true, firstName: true, lastName: true } },
        recordedBy: { select: { name: true } },
      },
    }),
    db.attendance.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const canEdit = user.role !== "TRAINER";
  const now = toLocalInput(new Date(), GYM_TZ);
  const pageHref = (p: number) =>
    `/attendance?${new URLSearchParams({ from, to, ...(result && { result }), page: String(p) })}`;

  return (
    <div className="grid gap-6">
      <h1 className="text-4xl font-semibold">Attendance</h1>

      <form
        aria-label="Filter attendance"
        className="flex flex-wrap items-end gap-3"
        action="/attendance"
      >
        <div className="grid gap-1.5">
          <Label htmlFor="from">From</Label>
          <Input id="from" name="from" type="date" defaultValue={from} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="to">To</Label>
          <Input id="to" name="to" type="date" defaultValue={to} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="result">Result</Label>
          <Select name="result" defaultValue={result ?? "ALL"} items={RESULTS}>
            <SelectTrigger id="result" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RESULTS.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" variant="outline">
          Show
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}. Showing today instead.
        </p>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Checked in</TableHead>
            <TableHead>Member</TableHead>
            <TableHead>Result</TableHead>
            <TableHead>How</TableHead>
            <TableHead>Recorded by</TableHead>
            <TableHead>Checked out</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((a) => (
            <TableRow key={a.id}>
              <TableCell>{formatDateTime(a.checkInAt)}</TableCell>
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
                <AttendanceResult result={a.result} denyReason={a.denyReason} />
              </TableCell>
              <TableCell>
                {a.method === "QR" ? "Code" : "Name search"}
              </TableCell>
              <TableCell>{a.recordedBy.name}</TableCell>
              <TableCell>
                <span className="mr-2">
                  {a.checkOutAt ? formatDateTime(a.checkOutAt) : ""}
                </span>
                {canEdit && a.result === "GRANTED" && a.member && (
                  <CheckOutButton
                    id={a.id}
                    memberName={fullName(a.member)}
                    defaultValue={
                      a.checkOutAt ? toLocalInput(a.checkOutAt, GYM_TZ) : now
                    }
                    min={toLocalInput(a.checkInAt, GYM_TZ)}
                    max={now}
                  />
                )}
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-muted-foreground">
                No check-ins in this range.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <nav aria-label="Pagination" className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground">
          {total} record{total === 1 ? "" : "s"}, page {Math.min(page, pages)}{" "}
          of {pages}
        </span>
        {page > 1 && <Link href={pageHref(page - 1)}>Previous</Link>}
        {page < pages && <Link href={pageHref(page + 1)}>Next</Link>}
      </nav>
    </div>
  );
}
