import { type Bar, BarChart } from "@/components/bar-chart";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { requireRole } from "@/lib/dal";
import { formatDay, GYM_TZ } from "@/lib/memberships";
import { dayRange, fillHours, fillPeriods } from "@/lib/reports";
import { checkInsBy, checkInsByHour } from "@/lib/reports-db";
import { readRange } from "../attendance/range";

const GROUPS = [
  { value: "day", label: "By day" },
  { value: "month", label: "By month" },
];

const periodLabel = (key: string, groupBy: "day" | "month") =>
  groupBy === "day"
    ? new Date(`${key}T12:00:00Z`).toLocaleDateString("en-PH", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
      })
    : new Date(`${key}-15T12:00:00Z`).toLocaleDateString("en-PH", {
        timeZone: "UTC",
        month: "short",
        year: "numeric",
      });
const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

export default async function ReportsPage({
  searchParams,
}: PageProps<"/reports">) {
  await requireRole("ADMIN", "STAFF");
  const params = await searchParams;
  const { from, to, error } = readRange(params, 30);
  const groupBy = params.groupBy === "month" ? "month" : "day";
  const { start, end } = dayRange(from, to, GYM_TZ);

  const [periods, hours] = await Promise.all([
    checkInsBy(groupBy, start, end),
    checkInsByHour(start, end),
  ]);
  const series: Bar[] = fillPeriods(from, to, groupBy, periods).map((p) => ({
    ...p,
    label: periodLabel(p.key, groupBy),
  }));
  const byHour: Bar[] = fillHours(hours).map((h) => ({
    key: String(h.hour),
    n: h.n,
    label: hourLabel(h.hour),
  }));
  const total = series.reduce((s, p) => s + p.n, 0);
  const rangeText = `${formatDay(start)} to ${formatDay(new Date(end.getTime() - 1))}`;

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-semibold">Reports</h1>
        <a
          href={`/api/reports/attendance.csv?${new URLSearchParams({ from, to })}`}
          className={buttonVariants({ variant: "outline" })}
          download
        >
          Export CSV
        </a>
      </div>

      <form
        aria-label="Report range"
        action="/reports"
        className="flex flex-wrap items-end gap-3"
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
          <Label htmlFor="groupBy">Group</Label>
          <Select name="groupBy" defaultValue={groupBy} items={GROUPS}>
            <SelectTrigger id="groupBy" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GROUPS.map((g) => (
                <SelectItem key={g.value} value={g.value}>
                  {g.label}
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
          {error}. Showing the last 30 days instead.
        </p>
      )}

      <section aria-labelledby="checkins-heading" className="grid gap-4">
        <div className="grid gap-1">
          <h2
            id="checkins-heading"
            className="font-heading text-2xl font-semibold"
          >
            Check-ins {groupBy === "day" ? "per day" : "per month"}
          </h2>
          <p className="text-muted-foreground">
            {total.toLocaleString("en-PH")} check-in{total === 1 ? "" : "s"},{" "}
            {rangeText}
          </p>
        </div>
        <BarChart
          title={`Check-ins ${groupBy === "day" ? "per day" : "per month"}, ${rangeText}`}
          data={series}
          unit={["check-in", "check-ins"]}
        />
      </section>

      <section aria-labelledby="hours-heading" className="grid gap-4">
        <div className="grid gap-1">
          <h2
            id="hours-heading"
            className="font-heading text-2xl font-semibold"
          >
            Peak hours
          </h2>
          <p className="text-muted-foreground">
            Check-ins by hour of day, gym time, {rangeText}
          </p>
        </div>
        <BarChart
          title={`Check-ins by hour of day, ${rangeText}`}
          data={byHour}
          unit={["check-in", "check-ins"]}
        />
      </section>
    </div>
  );
}
