"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { assignSchema, freezeSchema, renewSchema } from "@/lib/schemas";

type Plan = { id: string; name: string };

async function post(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  if (res.ok) return null;
  const json = await res.json().catch(() => ({}));
  const field = Object.values(json.fieldErrors ?? {}).flat()[0] as
    string | undefined;
  return field ?? json.error ?? `Request failed (${res.status})`;
}

// Day strings compare correctly as text, so the date input's min works with them.
const nextDay = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);

export function MembershipActions({
  memberId,
  plans,
  today,
  canAssign,
  renew,
  freezeId,
  unfreezeId,
}: {
  memberId: string;
  plans: Plan[];
  today: string;
  canAssign: boolean;
  renew: { id: string; planId: string } | null;
  freezeId: string | null;
  unfreezeId: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<"assign" | "renew" | "freeze" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const done = () => {
    setOpen(null);
    router.refresh();
  };
  const defaultPlan = plans.some((p) => p.id === renew?.planId)
    ? renew!.planId
    : "";

  return (
    <div className="grid justify-items-end gap-2">
      <div className="flex flex-wrap gap-2">
        {canAssign && (
          <Button onClick={() => setOpen("assign")}>Assign membership</Button>
        )}
        {renew && (
          <Button variant="outline" onClick={() => setOpen("renew")}>
            Renew
          </Button>
        )}
        {freezeId && (
          <Button variant="outline" onClick={() => setOpen("freeze")}>
            Freeze
          </Button>
        )}
        {unfreezeId && (
          <Button
            variant="outline"
            onClick={async () => {
              setError(await post(`/api/memberships/${unfreezeId}/unfreeze`));
              router.refresh();
            }}
          >
            Unfreeze
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {open === "assign" && (
        <ActionDialog
          title="Assign membership"
          description="The membership runs for the plan's length from the start day."
          schema={assignSchema}
          defaults={{ planId: "", startDay: today }}
          submitLabel="Assign"
          url={`/api/members/${memberId}/memberships`}
          plans={plans}
          dateField={{ name: "startDay", label: "Start day" }}
          onClose={() => setOpen(null)}
          onDone={done}
        />
      )}
      {open === "renew" && renew && (
        <ActionDialog
          title="Renew membership"
          description="The renewal starts when the current membership ends, or today if it already has."
          schema={renewSchema}
          defaults={{ planId: defaultPlan }}
          submitLabel="Renew"
          url={`/api/memberships/${renew.id}/renew`}
          plans={plans}
          onClose={() => setOpen(null)}
          onDone={done}
        />
      )}
      {open === "freeze" && freezeId && (
        <ActionDialog
          title="Freeze membership"
          description="The freeze starts today. The end date moves later by the days frozen."
          schema={freezeSchema}
          defaults={{ until: "" }}
          submitLabel="Freeze"
          url={`/api/memberships/${freezeId}/freeze`}
          dateField={{
            name: "until",
            label: "Frozen until",
            min: nextDay(today),
          }}
          onClose={() => setOpen(null)}
          onDone={done}
        />
      )}
    </div>
  );
}

// All three forms have only string fields (plan id, YYYY-MM-DD days).
type Fields = Record<string, string>;

function ActionDialog({
  title,
  description,
  schema,
  defaults,
  submitLabel,
  url,
  plans,
  dateField,
  onClose,
  onDone,
}: {
  title: string;
  description: string;
  schema: z.ZodType<Fields, Fields>;
  defaults: Fields;
  submitLabel: string;
  url: string;
  plans?: Plan[];
  dateField?: { name: string; label: string; min?: string };
  onClose: () => void;
  onDone: () => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: defaults });

  const onSubmit = handleSubmit(async (values) => {
    const error = await post(url, values);
    if (error) return setError("root", { message: error });
    onDone();
  });

  const message = (name: string) =>
    (errors as Record<string, { message?: string } | undefined>)[name]?.message;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-3">
          {plans && (
            <div className="grid gap-2">
              <Label htmlFor="membership-plan">Plan</Label>
              <Controller
                control={control}
                name="planId"
                render={({ field }) => (
                  <Select
                    value={field.value || null}
                    onValueChange={field.onChange}
                    items={plans.map((p) => ({ value: p.id, label: p.name }))}
                  >
                    <SelectTrigger
                      id="membership-plan"
                      className="w-full"
                      aria-invalid={!!message("planId")}
                    >
                      <SelectValue placeholder="Pick a plan" />
                    </SelectTrigger>
                    <SelectContent>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-sm text-destructive">{message("planId")}</p>
            </div>
          )}
          {dateField && (
            <div className="grid gap-2">
              <Label htmlFor="membership-date">{dateField.label}</Label>
              <Input
                id="membership-date"
                type="date"
                min={dateField.min}
                aria-invalid={!!message(dateField.name)}
                aria-describedby="membership-date-error"
                {...register(dateField.name)}
              />
              <p
                id="membership-date-error"
                className="text-sm text-destructive"
              >
                {message(dateField.name)}
              </p>
            </div>
          )}
          {errors.root && (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.message}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
