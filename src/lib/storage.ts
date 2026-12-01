import "server-only";

// Supabase Storage REST API, called directly (a few fetches don't justify supabase-js).
const BUCKET = "member-photos";
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  // Legacy keys are JWTs and go in Authorization; new sb_secret_ keys only go in apikey.
  const headers: Record<string, string> = { apikey: key };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  return { base: `${url.replace(/\/$/, "")}/storage/v1`, headers };
}

export const storageConfigured = () =>
  !!process.env.SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function uploadPhoto(path: string, file: File) {
  const { base, headers } = config();
  const res = await fetch(`${base}/object/${BUCKET}/${path}`, {
    method: "POST",
    headers: { ...headers, "Content-Type": file.type, "x-upsert": "true" },
    body: file,
  });
  if (!res.ok)
    throw new Error(`Photo upload failed (${res.status}): ${await res.text()}`);
}

/** A short-lived URL for a private photo, or null if storage isn't set up or the file is missing. */
export async function signedPhotoUrl(path: string, expiresIn = 600) {
  if (!storageConfigured()) return null;
  const { base, headers } = config();
  const res = await fetch(`${base}/object/sign/${BUCKET}/${path}`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const { signedURL } = (await res.json()) as { signedURL: string };
  return `${base}${signedURL}`;
}
