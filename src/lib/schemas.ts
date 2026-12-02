import { z } from "zod";

// Shared by forms (client) and API routes (server), so the rules can't drift apart.

const planFields = z.object({
  name: z.string().trim().min(1, "Enter a name").max(80),
  type: z.enum(["TIME", "VISITS"]),
  durationDays: z
    .number("Enter a number")
    .int()
    .min(1, "At least 1 day")
    .max(3660),
  visitLimit: z.number().int().min(1, "At least 1 visit").max(1000).nullable(),
  priceCents: z.number("Enter a price").int().min(0, "Can't be negative"),
});

const visitLimitRule = (
  plan: { type: string; visitLimit: number | null },
  ctx: z.RefinementCtx,
) => {
  if (plan.type === "VISITS" && plan.visitLimit === null) {
    ctx.addIssue({
      code: "custom",
      path: ["visitLimit"],
      message: "Visit packs need a visit limit",
    });
  }
  if (plan.type === "TIME" && plan.visitLimit !== null) {
    ctx.addIssue({
      code: "custom",
      path: ["visitLimit"],
      message: "Only visit packs have a limit",
    });
  }
};

export const planSchema = planFields.superRefine(visitLimitRule);
export const planUpdateSchema = planFields
  .extend({ archived: z.boolean() })
  .superRefine(visitLimitRule);

// Accept "" or null for blanks: forms submit parsed output (null), so parsing twice must work.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null);

export const MEMBER_STATUSES = ["ACTIVE", "INACTIVE", "BANNED"] as const;

// Calendar days in gym time (YYYY-MM-DD); src/lib/memberships.ts turns them into instants.
const gymDay = z.iso.date("Pick a date");
const planId = z.string().min(1, "Pick a plan");

export const assignSchema = z.object({ planId, startDay: gymDay });
export const renewSchema = z.object({ planId });
export const freezeSchema = z.object({ until: gymDay });

export const MAX_REPORT_DAYS = 366;

// Report and log filters: whole gym days, `to` inclusive.
export const rangeSchema = z
  .object({ from: gymDay, to: gymDay })
  .refine((r) => r.from <= r.to, {
    path: ["to"],
    message: "The end date must be on or after the start date",
  })
  .refine(
    (r) =>
      (Date.parse(r.to) - Date.parse(r.from)) / 86_400_000 < MAX_REPORT_DAYS,
    { path: ["to"], message: `Pick at most ${MAX_REPORT_DAYS} days` },
  );

// Gym-time wall clock from a datetime-local input.
export const checkOutSchema = z.object({
  checkOutAt: z.iso.datetime({ local: true, message: "Pick a time" }),
});

// A scanned or typed member code (QR), or a member picked from search (MANUAL).
export const checkInSchema = z.union([
  z.object({
    code: z
      .string()
      .max(64)
      .transform((c) => c.replace(/\s+/g, "").toUpperCase())
      .pipe(z.string().min(1, "Scan or type a member code")),
  }),
  z.object({ memberId: z.string().min(1).max(64) }),
]);

export const memberSchema = z.object({
  firstName: z.string().trim().min(1, "Enter a first name").max(60),
  lastName: z.string().trim().min(1, "Enter a last name").max(60),
  email: z
    .union([z.email("Enter a valid email"), z.literal(""), z.null()])
    .optional()
    .transform((v) => v?.toLowerCase() || null),
  phone: optionalText(30),
  notes: optionalText(1000),
  status: z.enum(MEMBER_STATUSES),
});
