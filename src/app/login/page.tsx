"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

const schema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

export default function LoginPage() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    const { error } = await authClient.signIn.email(values);
    if (error)
      return setError("root", { message: error.message ?? "Sign-in failed" });
    router.replace("/");
    router.refresh();
  });

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="grid w-full max-w-sm gap-8">
        <div className="grid gap-3">
          <p className="font-heading text-xl font-bold">Gym Attendance</p>
          <h1 className="text-5xl font-semibold">Staff sign in</h1>
          <p className="text-muted-foreground">
            Use the email your admin set up for you.
          </p>
        </div>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              aria-invalid={!!errors.email}
              aria-describedby="email-error"
              {...register("email")}
            />
            <p id="email-error" className="text-sm text-destructive">
              {errors.email?.message}
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              aria-describedby="password-error"
              {...register("password")}
            />
            <p id="password-error" className="text-sm text-destructive">
              {errors.password?.message}
            </p>
          </div>
          {errors.root && (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.message}
            </p>
          )}
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
    </main>
  );
}
