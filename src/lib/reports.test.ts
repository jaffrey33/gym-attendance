import { describe, expect, it } from "vitest";
import { localToUtc, toLocalInput } from "@/lib/memberships";
import {
  csvCell,
  dayRange,
  fillHours,
  fillPeriods,
  toCsv,
} from "@/lib/reports";
import { rangeSchema } from "@/lib/schemas";

const MNL = "Asia/Manila";

describe("dayRange", () => {
  it("covers whole gym days, end exclusive", () => {
    const { start, end } = dayRange("2026-12-01", "2026-12-02", MNL);
    expect(start.toISOString()).toBe("2026-11-30T16:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-02T16:00:00.000Z");
  });
});

describe("gym wall-clock times", () => {
  it("round-trips a datetime-local value", () => {
    const at = localToUtc("2026-12-01T18:45", MNL);
    expect(at.toISOString()).toBe("2026-12-01T10:45:00.000Z");
    expect(toLocalInput(at, MNL)).toBe("2026-12-01T18:45");
    expect(toLocalInput(localToUtc("2026-12-01T00:05", MNL), MNL)).toBe(
      "2026-12-01T00:05",
    );
  });
});

describe("fillPeriods", () => {
  it("fills missing days with zero", () => {
    expect(
      fillPeriods("2026-11-29", "2026-12-02", "day", [
        { key: "2026-11-30", n: 3 },
      ]),
    ).toEqual([
      { key: "2026-11-29", n: 0 },
      { key: "2026-11-30", n: 3 },
      { key: "2026-12-01", n: 0 },
      { key: "2026-12-02", n: 0 },
    ]);
  });
  it("lists each month once", () => {
    expect(
      fillPeriods("2026-11-15", "2027-01-03", "month", [
        { key: "2026-12", n: 9 },
      ]),
    ).toEqual([
      { key: "2026-11", n: 0 },
      { key: "2026-12", n: 9 },
      { key: "2027-01", n: 0 },
    ]);
  });
});

describe("fillHours", () => {
  it("returns all 24 hours", () => {
    const hours = fillHours([{ hour: 18, n: 5 }]);
    expect(hours).toHaveLength(24);
    expect(hours[18]).toEqual({ hour: 18, n: 5 });
    expect(hours[0]).toEqual({ hour: 0, n: 0 });
  });
});

describe("CSV", () => {
  it("quotes and neutralises formulas", () => {
    expect(csvCell("Ana")).toBe("Ana");
    expect(csvCell('Dela Cruz, "Jun"')).toBe('"Dela Cruz, ""Jun"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-1+2")).toBe("'-1+2");
    expect(csvCell(null)).toBe("");
    expect(
      toCsv([
        ["a", 1],
        ["b", null],
      ]),
    ).toBe("a,1\r\nb,\r\n");
  });
});

describe("rangeSchema", () => {
  it("rejects backwards and over-long ranges", () => {
    expect(
      rangeSchema.safeParse({ from: "2026-12-01", to: "2026-12-01" }).success,
    ).toBe(true);
    expect(
      rangeSchema.safeParse({ from: "2026-12-02", to: "2026-12-01" }).success,
    ).toBe(false);
    expect(
      rangeSchema.safeParse({ from: "2025-01-01", to: "2026-12-01" }).success,
    ).toBe(false);
    expect(
      rangeSchema.safeParse({ from: "2025-12-01", to: "2026-12-01" }).success,
    ).toBe(true);
  });
});
