import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/dal";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">Loading…</p>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

// Reads the session, so it must render inside the Suspense boundary above.
async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex min-h-14 flex-wrap items-center gap-x-6 gap-y-2 bg-rubber px-4 text-sm text-white sm:px-6 print:hidden">
        <Link
          href="/"
          className="font-heading text-xl font-bold focus-visible:outline-2 focus-visible:outline-plate-yellow"
        >
          Gym Attendance
        </Link>
        <NavLinks isAdmin={user.role === "ADMIN"} />
        <form
          role="search"
          action="/members"
          className="order-last w-full pb-3 sm:order-none sm:ml-auto sm:w-64 sm:pb-0"
        >
          <input
            name="q"
            type="search"
            placeholder="Find a member"
            aria-label="Find a member by name, phone or code"
            className="h-9 w-full rounded-md border border-white/15 bg-white/10 px-3 text-white placeholder:text-white/60 focus-visible:border-plate-yellow focus-visible:outline-none"
          />
        </form>
        <div className="ml-auto flex items-center gap-3 sm:ml-0">
          <span>
            {user.name} <span className="text-white/60">({user.role})</span>
          </span>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
