import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/dal";
import { Kiosk } from "./kiosk";

export const metadata: Metadata = { title: "Kiosk · Gym Attendance" };

// Full screen, outside the staff shell. Any signed-in role can run it (PLAN.md role matrix).
export default function KioskPage() {
  return (
    <Suspense>
      <SignedInKiosk />
    </Suspense>
  );
}

async function SignedInKiosk() {
  await requireUser();
  return <Kiosk />;
}
