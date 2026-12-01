import "server-only";
import { z } from "zod";
import { getSession } from "@/lib/dal";
import type { Role } from "@/lib/roles";

export const fail = (
  status: number,
  error: string,
  fieldErrors?: Record<string, string[] | undefined>,
) => Response.json({ error, fieldErrors }, { status });

/** The signed-in user if their role is allowed, otherwise a 401/403 Response to return. */
export async function apiUser(...roles: Role[]) {
  const session = await getSession();
  if (!session) return fail(401, "Not signed in");
  if (!roles.includes(session.user.role as Role))
    return fail(403, "Not allowed");
  return session.user;
}

/** Parsed JSON body, otherwise a 400 Response with field errors. */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T) {
  const result = schema.safeParse(await req.json().catch(() => undefined));
  if (!result.success) {
    return fail(400, "Invalid input", z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}
