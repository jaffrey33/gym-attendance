// Pure helpers for the dashboard, attendance log and reports. Days are YYYY-MM-DD in gym time.
import { addDays, dayStart } from "@/lib/memberships";

/** UTC bounds for whole gym days `from`..`to` (inclusive): checkInAt >= start AND < end. */
export const dayRange = (from: string, to: string, tz: string) => ({
  start: dayStart(from, tz),
  end: dayStart(addDays(to, 1), tz),
});

export type Count = { key: string; n: number };

/** Every day (YYYY-MM-DD) or month (YYYY-MM) in the range, with 0 where nothing happened. */
export function fillPeriods(
  from: string,
  to: string,
  groupBy: "day" | "month",
  counts: Count[],
): Count[] {
  const byKey = new Map(counts.map((c) => [c.key, c.n]));
  const keys: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const key = groupBy === "day" ? d : d.slice(0, 7);
    if (keys.at(-1) !== key) keys.push(key);
  }
  return keys.map((key) => ({ key, n: byKey.get(key) ?? 0 }));
}

/** Hours 0–23, with 0 where nothing happened. */
export function fillHours(counts: { hour: number; n: number }[]) {
  const byHour = new Map(counts.map((c) => [c.hour, c.n]));
  return Array.from({ length: 24 }, (_, hour) => ({
    hour,
    n: byHour.get(hour) ?? 0,
  }));
}

/**
 * One CSV cell. Quotes when needed, and stops spreadsheet formula injection:
 * a staff-typed name like "=HYPERLINK(...)" must stay text when opened in Excel.
 */
export function csvCell(value: string | number | null) {
  let s = value === null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (rows: (string | number | null)[][]) =>
  rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
