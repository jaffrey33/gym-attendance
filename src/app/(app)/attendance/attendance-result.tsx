import { Badge } from "@/components/ui/badge";
import type { DenyReason } from "@/lib/checkin";

export const REASON_LABEL: Record<DenyReason, string> = {
  NOT_FOUND: "Unknown code",
  BANNED: "Banned",
  NO_MEMBERSHIP: "No membership",
  NOT_STARTED: "Not started yet",
  EXPIRED: "Expired",
  FROZEN: "Frozen",
  NO_VISITS_LEFT: "No visits left",
  ALREADY_CHECKED_IN: "Already checked in",
};

export function AttendanceResult({
  result,
  denyReason,
}: {
  result: "GRANTED" | "DENIED";
  denyReason: DenyReason | null;
}) {
  return result === "GRANTED" ? (
    <Badge className="rounded-sm bg-plate-green text-white">Checked in</Badge>
  ) : (
    <span className="text-destructive">
      Denied: {denyReason ? REASON_LABEL[denyReason] : "Unknown"}
    </span>
  );
}
