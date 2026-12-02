import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto grid w-full max-w-md flex-1 content-center gap-4 p-6">
      <h1 className="text-5xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">
        This page doesn&apos;t exist, or the member or plan was removed.
      </p>
      <Link href="/" className={buttonVariants({ className: "w-fit" })}>
        Go to the dashboard
      </Link>
    </main>
  );
}
