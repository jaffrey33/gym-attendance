"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);
  // Server errors arrive with a digest that matches the line in the Vercel logs.
  const digest =
    error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <main className="mx-auto grid w-full max-w-md flex-1 content-center gap-4 p-6">
      <h1 className="text-5xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">
        The page couldn&apos;t load. Try again, and if it keeps happening, tell
        your admin{digest ? ` and give them code ${digest}` : ""}.
      </p>
      <div className="flex gap-2">
        <Button onClick={() => retry()}>Try again</Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Go to the dashboard
        </Link>
      </div>
    </main>
  );
}
