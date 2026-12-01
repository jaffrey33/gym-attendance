import Link from "next/link";

export default function Forbidden() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6">
      <h1 className="text-4xl font-semibold">403 · Not allowed</h1>
      <p className="text-muted-foreground">
        Your role can&apos;t open this page.
      </p>
      <Link href="/" className="underline">
        Back to dashboard
      </Link>
    </main>
  );
}
