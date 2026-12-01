"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { planSchema } from "@/lib/schemas";

type Plan = z.infer<typeof planSchema> & { id: string; archived: boolean };

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

async function send(url: string, method: string, body: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.ok) return null;
  const json = await res.json().catch(() => ({}));
  return (json.error as string) ?? `Request failed (${res.status})`;
}

export function PlansTable({
  plans,
  canEdit,
}: {
  plans: Plan[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggleArchived({ id, archived, ...plan }: Plan) {
    setError(
      await send(`/api/plans/${id}`, "PATCH", { ...plan, archived: !archived }),
    );
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-semibold">Plans</h1>
        {canEdit && <Button onClick={() => setEditing("new")}>Add plan</Button>}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Length</TableHead>
            <TableHead>Visits</TableHead>
            <TableHead>Price</TableHead>
            <TableHead>Status</TableHead>
            {canEdit && <TableHead className="sr-only">Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {plans.map((p) => (
            <TableRow key={p.id}>
              <TableCell>{p.name}</TableCell>
              <TableCell>{p.type === "TIME" ? "Time" : "Visit pack"}</TableCell>
              <TableCell>{p.durationDays} days</TableCell>
              <TableCell>{p.visitLimit ?? "Unlimited"}</TableCell>
              <TableCell>{peso.format(p.priceCents / 100)}</TableCell>
              <TableCell>
                {p.archived ? (
                  <Badge variant="outline">Archived</Badge>
                ) : (
                  <Badge variant="secondary">Active</Badge>
                )}
              </TableCell>
              {canEdit && (
                <TableCell className="space-x-2 text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Edit ${p.name}`}
                    onClick={() => setEditing(p)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`${p.archived ? "Restore" : "Archive"} ${p.name}`}
                    onClick={() => toggleArchived(p)}
                  >
                    {p.archived ? "Restore" : "Archive"}
                  </Button>
                </TableCell>
              )}
            </TableRow>
          ))}
          {plans.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="text-muted-foreground">
                No plans yet.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {editing && (
        <PlanDialog
          plan={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

// Shows pesos, stores centavos. Keeps its own text so typing "15." isn't rewritten to "15".
function PesoInput({
  cents,
  onCents,
  ...props
}: {
  cents: number;
  onCents: (cents: number) => void;
} & React.ComponentProps<"input">) {
  const [text, setText] = useState(
    Number.isFinite(cents) ? String(cents / 100) : "",
  );
  return (
    <Input
      {...props}
      type="number"
      min={0}
      step="0.01"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onCents(
          e.target.value === ""
            ? NaN
            : Math.round(Number(e.target.value) * 100),
        );
      }}
    />
  );
}

function PlanDialog({
  plan,
  onClose,
  onSaved,
}: {
  plan: Plan | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const {
    register,
    control,
    setValue,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(planSchema),
    defaultValues: plan ?? {
      name: "",
      type: "TIME" as const,
      durationDays: 30,
      visitLimit: null,
      priceCents: 0,
    },
  });
  const isVisits = useWatch({ control, name: "type" }) === "VISITS";

  const onSubmit = handleSubmit(async (values) => {
    const error = plan
      ? await send(`/api/plans/${plan.id}`, "PATCH", {
          ...values,
          archived: plan.archived,
        })
      : await send("/api/plans", "POST", values);
    if (error) return setError("root", { message: error });
    onSaved();
  });

  const fieldError = (name: keyof typeof errors) => (
    <p id={`plan-${name}-error`} className="text-sm text-destructive">
      {errors[name]?.message}
    </p>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{plan ? "Edit plan" : "Add plan"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-3">
          <div className="grid gap-2">
            <Label htmlFor="plan-name">Name</Label>
            <Input
              id="plan-name"
              aria-invalid={!!errors.name}
              aria-describedby="plan-name-error"
              {...register("name")}
            />
            {fieldError("name")}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="plan-type">Type</Label>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v);
                    if (v === "TIME") setValue("visitLimit", null);
                  }}
                >
                  <SelectTrigger id="plan-type" className="w-full">
                    <SelectValue>
                      {(v: string) => (v === "TIME" ? "Time" : "Visit pack")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TIME">Time</SelectItem>
                    <SelectItem value="VISITS">Visit pack</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="plan-days">Length (days)</Label>
              <Input
                id="plan-days"
                type="number"
                min={1}
                aria-invalid={!!errors.durationDays}
                aria-describedby="plan-durationDays-error"
                {...register("durationDays", { valueAsNumber: true })}
              />
              {fieldError("durationDays")}
            </div>
            {isVisits && (
              <div className="grid gap-2">
                <Label htmlFor="plan-visits">Visit limit</Label>
                <Input
                  id="plan-visits"
                  type="number"
                  min={1}
                  aria-invalid={!!errors.visitLimit}
                  aria-describedby="plan-visitLimit-error"
                  {...register("visitLimit", {
                    setValueAs: (v) =>
                      v === "" || v === null ? null : Number(v),
                  })}
                />
                {fieldError("visitLimit")}
              </div>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="plan-price">Price (₱)</Label>
            <Controller
              control={control}
              name="priceCents"
              render={({ field }) => (
                <PesoInput
                  id="plan-price"
                  cents={field.value}
                  onCents={field.onChange}
                  aria-invalid={!!errors.priceCents}
                  aria-describedby="plan-priceCents-error"
                />
              )}
            />
            {fieldError("priceCents")}
          </div>
          {errors.root && (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.message}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Save plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
