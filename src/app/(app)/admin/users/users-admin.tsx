"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
import { authClient } from "@/lib/auth-client";
import { ROLES, type Role } from "@/lib/roles";

type User = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: boolean | null;
};
type Result = { error: { message?: string } | null };

export function UsersAdmin({ users, meId }: { users: User[]; meId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  async function run(action: () => Promise<Result>) {
    setError(null);
    const { error } = await action();
    if (error) setError(error.message ?? "Something went wrong");
    router.refresh();
    return !error;
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-semibold">Staff users</h1>
        <Button onClick={() => setOpen(true)}>Add user</Button>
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
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="sr-only">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((u) => (
            <TableRow key={u.id}>
              <TableCell>{u.name}</TableCell>
              <TableCell>{u.email}</TableCell>
              <TableCell>
                <Select
                  value={u.role ?? undefined}
                  onValueChange={(role) =>
                    run(() =>
                      authClient.admin.setRole({
                        userId: u.id,
                        role: role as Role,
                      }),
                    )
                  }
                >
                  <SelectTrigger
                    aria-label={`Role for ${u.email}`}
                    className="w-32"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                {u.banned ? (
                  <Badge variant="destructive">Deactivated</Badge>
                ) : (
                  <Badge variant="secondary">Active</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                {u.id !== meId && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`${u.banned ? "Reactivate" : "Deactivate"} ${u.email}`}
                    onClick={() =>
                      run(() =>
                        u.banned
                          ? authClient.admin.unbanUser({ userId: u.id })
                          : authClient.admin.banUser({ userId: u.id }),
                      )
                    }
                  >
                    {u.banned ? "Reactivate" : "Deactivate"}
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <CreateUserDialog
        open={open}
        onOpenChange={setOpen}
        onCreate={(values) => run(() => authClient.admin.createUser(values))}
      />
    </div>
  );
}

const createSchema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters").max(128),
  role: z.enum(ROLES),
});
type CreateValues = z.infer<typeof createSchema>;

function CreateUserDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (values: CreateValues) => Promise<boolean>;
}) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: "", email: "", password: "", role: "STAFF" },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (await onCreate(values)) {
      reset();
      onOpenChange(false);
    }
  });

  const field = (
    name: "name" | "email" | "password",
    label: string,
    type = "text",
  ) => (
    <div className="grid gap-2">
      <Label htmlFor={`new-${name}`}>{label}</Label>
      <Input
        id={`new-${name}`}
        type={type}
        autoComplete="off"
        aria-invalid={!!errors[name]}
        aria-describedby={`new-${name}-error`}
        {...register(name)}
      />
      <p id={`new-${name}-error`} className="text-sm text-destructive">
        {errors[name]?.message}
      </p>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add staff user</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-3">
          {field("name", "Name")}
          {field("email", "Email", "email")}
          {field("password", "Temporary password", "password")}
          <div className="grid gap-2">
            <Label htmlFor="new-role">Role</Label>
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => field.onChange(v)}
                >
                  <SelectTrigger id="new-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating…" : "Create user"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
