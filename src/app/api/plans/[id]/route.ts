import { apiUser, fail, parseBody } from "@/lib/api";
import { db } from "@/lib/db";
import { planUpdateSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  ctx: RouteContext<"/api/plans/[id]">,
) {
  const user = await apiUser("ADMIN");
  if (user instanceof Response) return user;
  const data = await parseBody(req, planUpdateSchema);
  if (data instanceof Response) return data;
  const { id } = await ctx.params;
  const { count } = await db.plan.updateMany({ where: { id }, data });
  if (!count) return fail(404, "Plan not found");
  return Response.json(await db.plan.findUnique({ where: { id } }));
}
