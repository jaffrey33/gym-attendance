import { Badge } from "@/components/ui/badge";

// Plate colours: green = good to train, yellow = lapsed, red = refused at the desk.
export const STATUS_STYLE = {
  ACTIVE: {
    label: "Active",
    color: "bg-plate-green text-white",
    stripe: "bg-plate-green",
  },
  INACTIVE: {
    label: "Inactive",
    color: "bg-plate-yellow text-rubber",
    stripe: "bg-plate-yellow",
  },
  BANNED: {
    label: "Banned",
    color: "bg-plate-red text-white",
    stripe: "bg-plate-red",
  },
} as const;

export function StatusBadge({ status }: { status: keyof typeof STATUS_STYLE }) {
  const { label, color } = STATUS_STYLE[status];
  return (
    <Badge className={`rounded-sm ${color} [print-color-adjust:exact]`}>
      {label}
    </Badge>
  );
}
