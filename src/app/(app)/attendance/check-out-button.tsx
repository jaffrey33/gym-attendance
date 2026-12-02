"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CheckOutButton({
  id,
  memberName,
  defaultValue,
  min,
  max,
}: {
  id: string;
  memberName: string;
  defaultValue: string;
  min: string;
  max: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/attendance/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        checkOutAt: new FormData(e.currentTarget).get("checkOutAt"),
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      return setError(
        json.fieldErrors?.checkOutAt?.[0] ?? json.error ?? "Saving failed",
      );
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Set check-out for ${memberName}`}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Check out
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Check out {memberName}</DialogTitle>
            <DialogDescription>Times are in gym time.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} noValidate className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor={`checkout-${id}`}>Check-out time</Label>
              <Input
                id={`checkout-${id}`}
                name="checkOutAt"
                type="datetime-local"
                defaultValue={defaultValue}
                min={min}
                max={max}
                aria-invalid={!!error}
                aria-describedby={`checkout-${id}-error`}
              />
              <p
                id={`checkout-${id}-error`}
                role={error ? "alert" : undefined}
                className="text-sm text-destructive"
              >
                {error}
              </p>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save check-out"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
