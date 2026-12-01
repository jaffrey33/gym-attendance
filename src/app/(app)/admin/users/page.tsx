import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { UsersAdmin } from "./users-admin";

export default async function UsersPage() {
  const me = await requireRole("ADMIN");
  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, role: true, banned: true },
  });
  return <UsersAdmin users={users} meId={me.id} />;
}
