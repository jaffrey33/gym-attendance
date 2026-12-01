import { apiUser, fail } from "@/lib/api";
import { db } from "@/lib/db";
import {
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  storageConfigured,
  uploadPhoto,
} from "@/lib/storage";

export async function POST(
  req: Request,
  ctx: RouteContext<"/api/members/[id]/photo">,
) {
  const user = await apiUser("ADMIN", "STAFF");
  if (user instanceof Response) return user;
  if (!storageConfigured()) return fail(503, "Photo storage isn't configured");
  const { id } = await ctx.params;
  if (!(await db.member.findUnique({ where: { id }, select: { id: true } }))) {
    return fail(404, "Member not found");
  }

  const file = (await req.formData().catch(() => null))?.get("photo");
  if (!(file instanceof File))
    return fail(400, "Invalid input", { photo: ["Choose a photo"] });
  if (!PHOTO_TYPES.includes(file.type)) {
    return fail(400, "Invalid input", {
      photo: ["Use a JPEG, PNG or WebP image"],
    });
  }
  if (file.size > PHOTO_MAX_BYTES) {
    return fail(400, "Invalid input", {
      photo: ["Photo must be 2 MB or smaller"],
    });
  }

  // One object per member, overwritten on re-upload, so no orphaned files.
  const photoPath = `members/${id}`;
  await uploadPhoto(photoPath, file);
  await db.member.update({ where: { id }, data: { photoPath } });
  return Response.json({ photoPath });
}
