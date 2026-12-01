import { describe, expect, it } from "vitest";
import { canChangeStatus, generateMemberCode } from "@/lib/members";
import { memberSchema, planSchema } from "@/lib/schemas";

describe("generateMemberCode", () => {
  it("makes 8 unambiguous characters", () => {
    for (let i = 0; i < 200; i++)
      expect(generateMemberCode()).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });
  it("maps bytes onto the alphabet without bias", () => {
    expect(
      generateMemberCode(new Uint8Array([0, 31, 32, 255, 8, 13, 23, 24])),
    ).toBe("A9A9JPZ2");
  });
});

describe("canChangeStatus", () => {
  it("only lets ADMIN ban or unban", () => {
    expect(canChangeStatus("STAFF", "ACTIVE", "INACTIVE")).toBe(true);
    expect(canChangeStatus("STAFF", "ACTIVE", "BANNED")).toBe(false);
    expect(canChangeStatus("STAFF", "BANNED", "ACTIVE")).toBe(false);
    expect(canChangeStatus("STAFF", "BANNED", "BANNED")).toBe(false);
    expect(canChangeStatus("ADMIN", "BANNED", "ACTIVE")).toBe(true);
    expect(canChangeStatus("ADMIN", "ACTIVE", "BANNED")).toBe(true);
  });
});

describe("planSchema", () => {
  const base = { name: "Monthly", durationDays: 30, priceCents: 150000 };
  it("requires a visit limit only for visit packs", () => {
    expect(
      planSchema.safeParse({ ...base, type: "TIME", visitLimit: null }).success,
    ).toBe(true);
    expect(
      planSchema.safeParse({ ...base, type: "VISITS", visitLimit: 10 }).success,
    ).toBe(true);
    expect(
      planSchema.safeParse({ ...base, type: "VISITS", visitLimit: null })
        .success,
    ).toBe(false);
    expect(
      planSchema.safeParse({ ...base, type: "TIME", visitLimit: 10 }).success,
    ).toBe(false);
  });
  it("rejects zero days and negative prices", () => {
    expect(
      planSchema.safeParse({
        ...base,
        type: "TIME",
        visitLimit: null,
        durationDays: 0,
      }).success,
    ).toBe(false);
    expect(
      planSchema.safeParse({
        ...base,
        type: "TIME",
        visitLimit: null,
        priceCents: -1,
      }).success,
    ).toBe(false);
  });
});

describe("memberSchema", () => {
  it("turns blank optional fields into null and lowercases email", () => {
    const parsed = memberSchema.parse({
      firstName: " Ana ",
      lastName: "Reyes",
      email: "Ana@Example.COM",
      phone: "  ",
      notes: "",
      status: "ACTIVE",
    });
    expect(parsed).toEqual({
      firstName: "Ana",
      lastName: "Reyes",
      email: "ana@example.com",
      phone: null,
      notes: null,
      status: "ACTIVE",
    });
    expect(
      memberSchema.parse({ ...parsed, email: "", phone: "", notes: "" }).email,
    ).toBeNull();
    // Forms send the parsed output; the API parses it again.
    expect(memberSchema.parse(parsed)).toEqual(parsed);
  });

  it("still rejects a malformed email", () => {
    expect(
      memberSchema.safeParse({
        firstName: "A",
        lastName: "B",
        email: "nope",
        status: "ACTIVE",
      }).success,
    ).toBe(false);
  });
});
