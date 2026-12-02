import { apiUser, fail, parseBody } from "@/lib/api";
import { db } from "@/lib/db";
import { GYM_TZ, localToUtc } from "@/lib/memberships";
import { checkOutSchema } from "@/lib/schemas";

/** Set (or correct) when a member left. Times arrive as gym wall-clock. */
export async function PATCH(
  req: Request,
  ctx: RouteContext<"/api/attendance/[id]">,
) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  const data = await parseBody(req, checkOutSchema);
  if (data instanceof Response) return data;
  const { id } = await ctx.params;

  const row = await db.attendance.findUnique({
    where: { id },
    select: { checkInAt: true, result: true },
  });
  if (!row) return fail(404, "Check-in not found");
  if (row.result !== "GRANTED")
    return fail(409, "Only a successful check-in can have a check-out");

  // Minute precision, like the input: drop any seconds.
  const checkOutAt = localToUtc(data.checkOutAt.slice(0, 16), GYM_TZ);
  const floor = new Date(row.checkInAt);
  floor.setSeconds(0, 0);
  if (checkOutAt < floor)
    return fail(400, "Invalid input", {
      checkOutAt: ["Check-out can't be before check-in"],
    });
  if (checkOutAt.getTime() > Date.now() + 60_000)
    return fail(400, "Invalid input", {
      checkOutAt: ["Check-out can't be in the future"],
    });

  return Response.json(
    await db.attendance.update({ where: { id }, data: { checkOutAt } }),
  );
}
