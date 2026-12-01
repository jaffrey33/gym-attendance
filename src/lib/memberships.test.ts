import { describe, expect, it } from "vitest";
import {
  dayStart,
  freezeDays,
  membershipPeriod,
  membershipState,
  renewalStartDay,
  shiftDays,
  toDay,
  unusedFreezeDays,
} from "@/lib/memberships";

const MNL = "Asia/Manila"; // UTC+8, no DST
const at = (iso: string) => new Date(iso);

describe("dates in gym time", () => {
  it("stores a day as midnight in the gym's zone", () => {
    expect(dayStart("2026-12-01", MNL).toISOString()).toBe(
      "2026-11-30T16:00:00.000Z",
    );
    // 23:30 UTC on 30 Nov is already 1 Dec in Manila.
    expect(toDay(at("2026-11-30T23:30:00Z"), MNL)).toBe("2026-12-01");
  });

  it("handles DST zones", () => {
    // New York springs forward on 8 Mar 2026; midnight is still -05:00 that day.
    expect(dayStart("2026-03-08", "America/New_York").toISOString()).toBe(
      "2026-03-08T05:00:00.000Z",
    );
    expect(dayStart("2026-03-09", "America/New_York").toISOString()).toBe(
      "2026-03-09T04:00:00.000Z",
    );
  });
});

describe("membershipPeriod", () => {
  it("ends at midnight durationDays later, across month and year ends", () => {
    const { startDate, endDate } = membershipPeriod("2026-12-15", 30, MNL);
    expect(toDay(startDate, MNL)).toBe("2026-12-15");
    expect(toDay(endDate, MNL)).toBe("2027-01-14");
    expect(toDay(membershipPeriod("2028-02-01", 29, MNL).endDate, MNL)).toBe(
      "2028-03-01",
    ); // leap year
  });
});

describe("renewalStartDay", () => {
  const now = at("2026-12-10T02:00:00Z"); // 10 Dec, 10:00 in Manila
  it("starts when a current membership ends", () => {
    expect(
      renewalStartDay({ endDate: dayStart("2026-12-20", MNL) }, now, MNL),
    ).toBe("2026-12-20");
  });
  it("starts today if the membership already ended", () => {
    expect(
      renewalStartDay({ endDate: dayStart("2026-12-01", MNL) }, now, MNL),
    ).toBe("2026-12-10");
    expect(
      renewalStartDay({ endDate: dayStart("2026-12-10", MNL) }, now, MNL),
    ).toBe("2026-12-10");
  });
});

describe("membershipState", () => {
  const m = {
    startDate: dayStart("2026-12-01", MNL),
    endDate: dayStart("2026-12-31", MNL),
    status: "ACTIVE",
    frozenUntil: null,
  };
  it("reads the dates, not only the stored status", () => {
    expect(membershipState(m, at("2026-11-30T15:59:59Z"))).toBe("UPCOMING");
    expect(membershipState(m, at("2026-11-30T16:00:00Z"))).toBe("ACTIVE");
    expect(membershipState(m, at("2026-12-30T15:59:59Z"))).toBe("ACTIVE");
    expect(membershipState(m, at("2026-12-30T16:00:00Z"))).toBe("EXPIRED");
    expect(
      membershipState({ ...m, status: "CANCELLED" }, at("2026-12-05T00:00Z")),
    ).toBe("CANCELLED");
  });
  it("is frozen only until frozenUntil", () => {
    const frozen = {
      ...m,
      status: "FROZEN",
      frozenUntil: dayStart("2026-12-10", MNL),
    };
    expect(membershipState(frozen, at("2026-12-09T15:59:59Z"))).toBe("FROZEN");
    expect(membershipState(frozen, at("2026-12-09T16:00:00Z"))).toBe("ACTIVE");
  });
});

describe("freeze and unfreeze", () => {
  const now = at("2026-12-10T02:00:00Z"); // 10 Dec in Manila
  it("counts freeze days from today", () => {
    expect(freezeDays(now, "2026-12-17", MNL)).toEqual({ days: 7 });
    expect(freezeDays(now, "2026-12-10", MNL)).toHaveProperty("error");
    expect(freezeDays(now, "2027-12-11", MNL)).toHaveProperty("error");
  });
  it("extends and shortens the end date by whole gym days", () => {
    const end = dayStart("2026-12-31", MNL);
    expect(toDay(shiftDays(end, 7, MNL), MNL)).toBe("2027-01-07");
    expect(toDay(shiftDays(end, -3, MNL), MNL)).toBe("2026-12-28");
  });
  it("gives back only the days not used", () => {
    const until = dayStart("2026-12-17", MNL);
    expect(unusedFreezeDays(now, until, MNL)).toBe(7);
    expect(unusedFreezeDays(at("2026-12-14T02:00:00Z"), until, MNL)).toBe(3);
    expect(unusedFreezeDays(at("2026-12-20T02:00:00Z"), until, MNL)).toBe(0);
  });
});
