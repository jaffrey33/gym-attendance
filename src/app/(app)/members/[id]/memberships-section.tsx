import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { db } from "@/lib/db";
import {
  daysBetween,
  GYM_TZ,
  isOpen,
  type MembershipState,
  membershipState,
  toDay,
} from "@/lib/memberships";
import { MembershipActions } from "./membership-actions";

const STATE_STYLE: Record<MembershipState, { label: string; color: string }> = {
  ACTIVE: { label: "Active", color: "bg-plate-green text-white" },
  FROZEN: { label: "Frozen", color: "bg-plate-blue text-white" },
  UPCOMING: { label: "Starts later", color: "border-border text-foreground" },
  EXPIRED: { label: "Expired", color: "bg-muted text-muted-foreground" },
  CANCELLED: { label: "Cancelled", color: "bg-muted text-muted-foreground" },
};

const fmt = new Intl.DateTimeFormat("en-PH", {
  timeZone: GYM_TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
});
// endDate is the midnight after the last day.
const lastDay = (end: Date) => fmt.format(new Date(end.getTime() - 1));
const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

function StateBadge({ state }: { state: MembershipState }) {
  const { label, color } = STATE_STYLE[state];
  return <Badge className={`rounded-sm ${color}`}>{label}</Badge>;
}

export async function MembershipsSection({
  memberId,
  memberBanned,
  canEdit,
}: {
  memberId: string;
  memberBanned: boolean;
  canEdit: boolean;
}) {
  const [memberships, plans] = await Promise.all([
    db.membership.findMany({
      where: { memberId },
      orderBy: { endDate: "desc" },
      include: { plan: { select: { name: true } } },
    }),
    db.plan.findMany({
      where: { archived: false },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  const now = new Date();
  const today = toDay(now, GYM_TZ);
  const rows = memberships.map((m) => ({
    ...m,
    state: membershipState(m, now),
  }));
  const open = rows.filter((m) => isOpen(m, now));
  const current = open.find((m) => m.state !== "UPCOMING");
  const upcoming = open.find((m) => m.state === "UPCOMING");
  const latest = rows.find((m) => m.state !== "CANCELLED");
  const shown = current ?? upcoming;

  return (
    <section aria-labelledby="membership-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2
          id="membership-heading"
          className="font-heading text-2xl font-semibold"
        >
          Membership
        </h2>
        {canEdit && (
          <div className="ml-auto">
            <MembershipActions
              memberId={memberId}
              plans={plans}
              today={today}
              canAssign={!memberBanned && open.length === 0}
              renew={
                !memberBanned && latest && open.length < 2
                  ? { id: latest.id, planId: latest.planId }
                  : null
              }
              freezeId={current?.state === "ACTIVE" ? current.id : null}
              unfreezeId={current?.state === "FROZEN" ? current.id : null}
            />
          </div>
        )}
      </div>

      {shown ? (
        <div className="grid gap-1 rounded-lg border bg-card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-heading text-3xl font-semibold">
              {shown.plan.name}
            </p>
            <StateBadge state={shown.state} />
          </div>
          <p>
            {fmt.format(shown.startDate)} to {lastDay(shown.endDate)}
          </p>
          <p className="text-muted-foreground">
            {shown.state === "UPCOMING"
              ? `Starts in ${days(daysBetween(today, toDay(shown.startDate, GYM_TZ)))}`
              : `${days(daysBetween(today, toDay(shown.endDate, GYM_TZ)))} left`}
            {shown.visitLimit !== null &&
              `, ${shown.visitLimit - shown.visitsUsed} of ${shown.visitLimit} visits left`}
          </p>
          {shown.state === "FROZEN" && shown.frozenUntil && (
            <p>
              Frozen until {fmt.format(shown.frozenUntil)}. The end date has
              moved to cover the freeze.
            </p>
          )}
          {current && upcoming && (
            <p className="mt-2 border-t pt-3 text-muted-foreground">
              Renewal waiting: {upcoming.plan.name} from{" "}
              {fmt.format(upcoming.startDate)} to {lastDay(upcoming.endDate)}
            </p>
          )}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed p-5 text-muted-foreground">
          {memberBanned
            ? "Banned members can't get a membership."
            : latest
              ? `No current membership. The last one ended on ${lastDay(latest.endDate)}.`
              : canEdit
                ? "No membership yet. Assign one to let this member check in."
                : "No membership yet."}
        </p>
      )}

      {rows.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plan</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((m) => (
              <TableRow key={m.id}>
                <TableCell>{m.plan.name}</TableCell>
                <TableCell>{fmt.format(m.startDate)}</TableCell>
                <TableCell>{lastDay(m.endDate)}</TableCell>
                <TableCell>
                  <StateBadge state={m.state} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
