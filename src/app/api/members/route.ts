import { z } from "zod";
import { apiUser, fail, parseBody } from "@/lib/api";
import { db } from "@/lib/db";
import { searchMembers } from "@/lib/member-search";
import { canChangeStatus, generateMemberCode } from "@/lib/members";
import type { Role } from "@/lib/roles";
import { MEMBER_STATUSES, memberSchema } from "@/lib/schemas";

const querySchema = z.object({
  q: z.string().max(100).optional(),
  status: z.enum(MEMBER_STATUSES).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});

export async function GET(req: Request) {
  const user = await apiUser("ADMIN", "STAFF", "TRAINER");
  if (user instanceof Response) return user;
  const query = querySchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  if (!query.success) {
    return fail(400, "Invalid query", z.flattenError(query.error).fieldErrors);
  }
  return Response.json(await searchMembers(query.data));
}

export async function POST(req: Request) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  const data = await parseBody(req, memberSchema);
  if (data instanceof Response) return data;
  if (!canChangeStatus(user.role as Role, null, data.status)) {
    return fail(403, "Only an admin can ban members");
  }
  if (
    data.email &&
    (await db.member.findUnique({ where: { email: data.email } }))
  ) {
    return fail(400, "Invalid input", {
      email: ["Another member has this email"],
    });
  }
  // shortcut: no retry on a memberCode collision (1 in ~10^12 per pair); the caller just gets a 500 and resubmits.
  const member = await db.member.create({
    data: { ...data, memberCode: generateMemberCode() },
  });
  return Response.json(member, { status: 201 });
}
