import { describe, expect, it } from "vitest";
import { userChangeError } from "@/lib/roles";

const admin = { role: "ADMIN", banned: false };
const staff = { role: "STAFF", banned: false };

describe("userChangeError", () => {
  it("rejects unknown and multi roles everywhere a role can be set", () => {
    expect(
      userChangeError("/admin/create-user", { role: "OWNER" }, null, 1),
    ).toMatch(/Role/);
    expect(
      userChangeError("/admin/set-role", { role: "ADMIN,STAFF" }, staff, 1),
    ).toMatch(/Role/);
    expect(
      userChangeError("/admin/set-role", { role: ["ADMIN"] }, staff, 1),
    ).toMatch(/Role/);
    expect(
      userChangeError(
        "/admin/update-user",
        { data: { role: "user" } },
        staff,
        1,
      ),
    ).toMatch(/Role/);
  });

  it("allows valid roles and creates", () => {
    expect(
      userChangeError("/admin/create-user", { role: "TRAINER" }, null, 1),
    ).toBeNull();
    expect(userChangeError("/admin/create-user", {}, null, 1)).toBeNull();
    expect(
      userChangeError("/admin/set-role", { role: "ADMIN" }, staff, 1),
    ).toBeNull();
  });

  it("blocks removing the last active admin in every way", () => {
    const last = "Can't demote, deactivate or remove the last active admin";
    expect(
      userChangeError("/admin/set-role", { role: "STAFF" }, admin, 1),
    ).toBe(last);
    expect(userChangeError("/admin/ban-user", {}, admin, 1)).toBe(last);
    expect(userChangeError("/admin/remove-user", {}, admin, 1)).toBe(last);
    expect(
      userChangeError(
        "/admin/update-user",
        { data: { banned: true } },
        admin,
        1,
      ),
    ).toBe(last);
    expect(
      userChangeError(
        "/admin/update-user",
        { data: { role: "TRAINER" } },
        admin,
        1,
      ),
    ).toBe(last);
  });

  it("allows it when another active admin remains, or the target isn't an active admin", () => {
    expect(
      userChangeError("/admin/set-role", { role: "STAFF" }, admin, 2),
    ).toBeNull();
    expect(userChangeError("/admin/ban-user", {}, staff, 1)).toBeNull();
    expect(
      userChangeError(
        "/admin/remove-user",
        {},
        { role: "ADMIN", banned: true },
        1,
      ),
    ).toBeNull();
    expect(
      userChangeError("/admin/update-user", { data: { name: "X" } }, admin, 1),
    ).toBeNull();
  });

  it("won't remove a user who recorded check-ins, but still lets you deactivate them", () => {
    const busy = { role: "STAFF", banned: false, recordedCheckIns: 3 };
    expect(userChangeError("/admin/remove-user", {}, busy, 1)).toBe(
      "This user has recorded check-ins. Deactivate them instead.",
    );
    expect(userChangeError("/admin/ban-user", {}, busy, 1)).toBeNull();
    expect(
      userChangeError(
        "/admin/remove-user",
        {},
        { ...busy, recordedCheckIns: 0 },
        1,
      ),
    ).toBeNull();
  });
});
