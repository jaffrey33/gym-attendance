import { addDays, GYM_TZ, toDay } from "@/lib/memberships";
import { rangeSchema } from "@/lib/schemas";

/** The from/to filter from the URL, falling back to `defaultDays` ending today if it's missing or invalid. */
export function readRange(
  params: Record<string, string | string[] | undefined>,
  defaultDays: number,
) {
  const today = toDay(new Date(), GYM_TZ);
  const fallback = { from: addDays(today, 1 - defaultDays), to: today };
  if (!params.from && !params.to) return { ...fallback, error: null };
  const parsed = rangeSchema.safeParse({ from: params.from, to: params.to });
  return parsed.success
    ? { ...parsed.data, error: null }
    : { ...fallback, error: parsed.error.issues[0].message };
}
