import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { fullName } from "@/lib/members";
import { MemberForm } from "../../member-form";

export default async function EditMemberPage({
  params,
}: PageProps<"/members/[id]/edit">) {
  const user = await requireRole("ADMIN", "STAFF");
  const { id } = await params;
  const member = await db.member.findUnique({
    where: { id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      notes: true,
      status: true,
    },
  });
  if (!member) notFound();
  return (
    <div className="grid gap-4">
      <h1 className="text-4xl font-semibold">Edit {fullName(member)}</h1>
      <MemberForm
        canBan={user.role === "ADMIN"}
        member={{
          ...member,
          email: member.email ?? "",
          phone: member.phone ?? "",
          notes: member.notes ?? "",
        }}
      />
    </div>
  );
}
