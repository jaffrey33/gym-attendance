import { describe, expect, it } from "vitest";
import { type CheckInMembership, evaluateCheckIn } from "@/lib/checkin";

const at = (iso: string) => new Date(iso);
const NOW = at("2026-12-10T02:00:00Z");

const membership = (
  over: Partial<CheckInMembership> = {},
): CheckInMembership => ({
  startDate: at("2026-12-01T00:00:00Z"),
  endDate: at("2026-12-31T00:00:00Z"),
  status: "ACTIVE",
  frozenUntil: null,
  visitLimit: null,
  visitsUsed: 0,
  ...over,
});

const check = (over: Partial<Parameters<typeof evaluateCheckIn>[0]> = {}) =>
  evaluateCheckIn({
    member: { status: "ACTIVE" },
    memberships: [membership()],
    lastGrantedAt: null,
    now: NOW,
    cooldownMinutes: 60,
    ...over,
  });

const reason = (over: Parameters<typeof check>[0]) => {
  const d = check(over);
  return d.result === "DENIED" ? d.denyReason : "GRANTED";
};

describe("evaluateCheckIn", () => {
  it("grants a member with a running membership", () => {
    expect(check()).toMatchObject({
      result: "GRANTED",
      membership: { status: "ACTIVE" },
    });
  });

  it("applies each rule", () => {
    expect(reason({ member: null })).toBe("NOT_FOUND");
    expect(reason({ member: { status: "BANNED" } })).toBe("BANNED");
    expect(reason({ memberships: [] })).toBe("NO_MEMBERSHIP");
    expect(reason({ memberships: [membership({ status: "CANCELLED" })] })).toBe(
      "NO_MEMBERSHIP",
    );
    expect(
      reason({
        memberships: [membership({ startDate: at("2026-12-11T00:00:00Z") })],
      }),
    ).toBe("NOT_STARTED");
    expect(
      reason({
        memberships: [membership({ endDate: at("2026-12-05T00:00:00Z") })],
      }),
    ).toBe("EXPIRED");
    expect(
      reason({
        memberships: [
          membership({
            status: "FROZEN",
            frozenUntil: at("2026-12-12T00:00:00Z"),
          }),
        ],
      }),
    ).toBe("FROZEN");
    expect(
      reason({ memberships: [membership({ visitLimit: 10, visitsUsed: 10 })] }),
    ).toBe("NO_VISITS_LEFT");
    expect(reason({ lastGrantedAt: at("2026-12-10T01:30:00Z") })).toBe(
      "ALREADY_CHECKED_IN",
    );
  });

  it("checks rules in order", () => {
    // Banned beats everything about the membership.
    expect(reason({ member: { status: "BANNED" }, memberships: [] })).toBe(
      "BANNED",
    );
    // A future renewal after an expired one: not started, not expired.
    expect(
      reason({
        memberships: [
          membership({ endDate: at("2026-12-05T00:00:00Z") }),
          membership({
            startDate: at("2026-12-12T00:00:00Z"),
            endDate: at("2027-01-11T00:00:00Z"),
          }),
        ],
      }),
    ).toBe("NOT_STARTED");
    // Frozen beats no visits left, which beats the cooldown.
    expect(
      reason({
        memberships: [
          membership({
            status: "FROZEN",
            frozenUntil: at("2026-12-12T00:00:00Z"),
            visitLimit: 1,
            visitsUsed: 1,
          }),
        ],
        lastGrantedAt: NOW,
      }),
    ).toBe("FROZEN");
    expect(
      reason({
        memberships: [membership({ visitLimit: 1, visitsUsed: 1 })],
        lastGrantedAt: NOW,
      }),
    ).toBe("NO_VISITS_LEFT");
  });

  it("uses the current membership, not a queued renewal", () => {
    const renewal = membership({
      startDate: at("2026-12-31T00:00:00Z"),
      endDate: at("2027-01-30T00:00:00Z"),
      visitLimit: 5,
      visitsUsed: 5,
    });
    expect(check({ memberships: [renewal, membership()] })).toMatchObject({
      result: "GRANTED",
      membership: { endDate: at("2026-12-31T00:00:00Z") },
    });
  });

  it("handles the exact boundaries", () => {
    const m = membership();
    // endDate is exclusive.
    expect(
      reason({ now: at("2026-12-30T23:59:59.999Z"), memberships: [m] }),
    ).toBe("GRANTED");
    expect(reason({ now: m.endDate, memberships: [m] })).toBe("EXPIRED");
    // startDate is inclusive.
    expect(reason({ now: m.startDate, memberships: [m] })).toBe("GRANTED");
    // A freeze ends exactly at frozenUntil, even if status still says FROZEN.
    const frozen = membership({
      status: "FROZEN",
      frozenUntil: at("2026-12-10T02:00:00Z"),
    });
    expect(reason({ memberships: [frozen] })).toBe("GRANTED");
    // Cooldown: 59:59 later is denied, 60:00 later is allowed.
    expect(reason({ lastGrantedAt: at("2026-12-10T01:00:00.001Z") })).toBe(
      "ALREADY_CHECKED_IN",
    );
    expect(reason({ lastGrantedAt: at("2026-12-10T01:00:00Z") })).toBe(
      "GRANTED",
    );
    // The last visit of a pack is still allowed.
    expect(
      reason({ memberships: [membership({ visitLimit: 10, visitsUsed: 9 })] }),
    ).toBe("GRANTED");
  });
});
