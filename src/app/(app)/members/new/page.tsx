import { requireRole } from "@/lib/dal";
import { MemberForm } from "../member-form";

export default async function NewMemberPage() {
  const user = await requireRole("ADMIN", "STAFF");
  return (
    <div className="grid gap-4">
      <h1 className="text-4xl font-semibold">Add member</h1>
      <MemberForm canBan={user.role === "ADMIN"} />
    </div>
  );
}
