import type { Role } from "@/lib/roles";

// 32 symbols (no 0/O/1/I), so `byte % 32` is unbiased.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateMemberCode(
  bytes = crypto.getRandomValues(new Uint8Array(8)),
) {
  return Array.from(bytes, (b) => CODE_ALPHABET[b % 32]).join("");
}

/** Only ADMIN may ban or unban; anyone who can edit members may switch ACTIVE/INACTIVE. */
export function canChangeStatus(role: Role, from: string | null, to: string) {
  return role === "ADMIN" || (from !== "BANNED" && to !== "BANNED");
}

export const fullName = (m: { firstName: string; lastName: string }) =>
  `${m.firstName} ${m.lastName}`;
