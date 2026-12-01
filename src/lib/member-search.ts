import "server-only";
import type { MemberStatus, Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export const PAGE_SIZE = 25;

/** Every word must match one of name, email, phone or code ("juan cruz" finds Juan Dela Cruz). */
export async function searchMembers({
  q = "",
  status,
  page = 1,
}: {
  q?: string;
  status?: MemberStatus;
  page?: number;
}) {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  const where: Prisma.MemberWhereInput = {
    ...(status && { status }),
    AND: words.map((w) => ({
      OR: [
        { firstName: { contains: w, mode: "insensitive" } },
        { lastName: { contains: w, mode: "insensitive" } },
        { email: { contains: w, mode: "insensitive" } },
        { phone: { contains: w } },
        { memberCode: { contains: w.toUpperCase() } },
      ],
    })),
  };
  // shortcut: ILIKE scans the table; fine for one gym's few thousand members. Add pg_trgm indexes if search gets slow.
  const [members, total] = await Promise.all([
    db.member.findMany({
      where,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        memberCode: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        status: true,
      },
    }),
    db.member.count({ where }),
  ]);
  return { members, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}
