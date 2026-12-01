"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MEMBER_STATUSES, memberSchema } from "@/lib/schemas";

type Values = z.input<typeof memberSchema>;
type Field = Exclude<keyof Values, "status">;

export function MemberForm({
  member,
  canBan,
}: {
  member?: Values & { id: string };
  canBan: boolean;
}) {
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(memberSchema),
    defaultValues: member ?? {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      notes: "",
      status: "ACTIVE" as const,
    },
  });
  // Staff can't pick BANNED, and can't move a banned member off it either.
  const statuses = MEMBER_STATUSES.filter(
    (s) =>
      canBan || (member?.status === "BANNED" ? s === "BANNED" : s !== "BANNED"),
  );

  const onSubmit = handleSubmit(async (values) => {
    const res = await fetch(
      member ? `/api/members/${member.id}` : "/api/members",
      {
        method: member ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      },
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      for (const [name, messages] of Object.entries(json.fieldErrors ?? {})) {
        setError(name as Field, { message: (messages as string[])[0] });
      }
      return setError("root", {
        message: json.error ?? `Request failed (${res.status})`,
      });
    }
    router.push(`/members/${json.id}`);
    router.refresh();
  });

  const field = (
    name: Field,
    label: string,
    props: React.ComponentProps<"input"> = {},
  ) => (
    <div className="grid gap-2">
      <Label htmlFor={`member-${name}`}>{label}</Label>
      <Input
        id={`member-${name}`}
        aria-invalid={!!errors[name]}
        aria-describedby={`member-${name}-error`}
        {...props}
        {...register(name, { setValueAs: (v) => v ?? "" })}
      />
      <p id={`member-${name}-error`} className="text-sm text-destructive">
        {errors[name]?.message}
      </p>
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-lg gap-3">
      <div className="grid grid-cols-2 gap-3">
        {field("firstName", "First name", { autoComplete: "off" })}
        {field("lastName", "Last name", { autoComplete: "off" })}
      </div>
      {field("email", "Email (optional)", {
        type: "email",
        autoComplete: "off",
      })}
      {field("phone", "Phone (optional)", { type: "tel", autoComplete: "off" })}
      {field("notes", "Notes (optional)")}
      <div className="grid gap-2">
        <Label htmlFor="member-status">Status</Label>
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(v) => field.onChange(v)}
            >
              <SelectTrigger id="member-status" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>
      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : member ? "Save changes" : "Create member"}
        </Button>
      </div>
    </form>
  );
}
