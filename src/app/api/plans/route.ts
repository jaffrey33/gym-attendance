import { apiUser, parseBody } from "@/lib/api";
import { db } from "@/lib/db";
import { planSchema } from "@/lib/schemas";

export async function POST(req: Request) {
  const user = await apiUser("ADMIN");
  if (user instanceof Response) return user;
  const data = await parseBody(req, planSchema);
  if (data instanceof Response) return data;
  return Response.json(await db.plan.create({ data }), { status: 201 });
}
