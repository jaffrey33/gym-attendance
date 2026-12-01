import { db } from "@/lib/db";
import { requireUser } from "@/lib/dal";
import { PlansTable } from "./plans-table";

export default async function PlansPage() {
  const user = await requireUser();
  const plans = await db.plan.findMany({
    orderBy: [{ archived: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      type: true,
      durationDays: true,
      visitLimit: true,
      priceCents: true,
      archived: true,
    },
  });
  return <PlansTable plans={plans} canEdit={user.role === "ADMIN"} />;
}
