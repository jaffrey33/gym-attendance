import "dotenv/config";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// Creates the first ADMIN from SEED_ADMIN_* if no admin exists yet. Safe to run repeatedly.
const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;
if (!email || !password)
  throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD");

if (await db.user.count({ where: { role: "ADMIN" } })) {
  console.log("An admin already exists; nothing to seed.");
} else {
  await auth.api.createUser({
    body: { email, password, name: "Admin", role: "ADMIN" },
  });
  console.log(`Created admin ${email}`);
}
await db.$disconnect();
