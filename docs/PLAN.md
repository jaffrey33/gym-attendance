# Gym Attendance System — Plan

## Scope decisions

| Topic             | Decision                                                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Locations         | One gym. No Branch table.                                                                                                                |
| Kiosk             | Online only. If the network is down, staff record check-ins manually later.                                                              |
| Payments          | Out of scope. Staff take payment elsewhere and only assign or renew memberships here. Plan price is for display only.                    |
| Member login      | None. Members only use the kiosk. Staff can print or show a member's QR code.                                                            |
| Auth              | Better Auth: email and password, sessions stored in the database, Prisma adapter, a `role` field on User.                                |
| Timezone          | All timestamps are stored in UTC. `GYM_TIMEZONE` (e.g. `Asia/Manila`) sets the day boundaries for "today", daily reports and peak hours. |
| Check-in cooldown | `CHECKIN_COOLDOWN_MINUTES`, default 60.                                                                                                  |
| Photos            | Supabase Storage, private bucket `member-photos`, one object per member (`members/<id>`), shown through 10-minute signed URLs.           |
| Currency          | PHP. Prices stored as integer centavos, display only.                                                                                    |

**Out of MVP:** payments, multiple branches, member portal, offline kiosk, email/SMS notifications, class booking, check-out at the kiosk (`checkOutAt` exists, but only staff set it).

## Roles

| Capability                                         | ADMIN | STAFF (front desk) | TRAINER |
| -------------------------------------------------- | :---: | :----------------: | :-----: |
| Manage staff users and roles                       |  ✅   |                    |         |
| Manage plans                                       |  ✅   |        read        |  read   |
| Create and edit members, change status (incl. ban) |  ✅   |    ✅ (no ban)     |         |
| View members and attendance history                |  ✅   |         ✅         |   ✅    |
| Assign, renew and freeze memberships               |  ✅   |         ✅         |         |
| Run the kiosk, check in manually                   |  ✅   |         ✅         |   ✅    |
| Dashboard                                          |  ✅   |         ✅         |   ✅    |
| Reports and CSV export                             |  ✅   |         ✅         |         |

The kiosk is a browser on a front-desk device, signed in as a STAFF (or ADMIN) user. Every check-in records who was signed in as `recordedById`.

## User stories and acceptance criteria

### Admin

1. **Manage staff accounts.** As an admin I can create, deactivate and change the role of staff users.
   - Only ADMIN can reach `/admin/users` and the user-management endpoints (`/api/auth/admin/*`). Other roles get 403 from both.
   - A deactivated user cannot log in, and their existing sessions are revoked.
   - The last remaining active ADMIN cannot be demoted or deactivated.
2. **Manage plans.** As an admin I can create and edit plans (monthly, quarterly, annual, day pass, visit pack).
   - A plan has a name, a type (`TIME` or `VISITS`), `durationDays`, `visitLimit` (required for VISITS, empty for TIME) and a display price.
   - A plan can be archived. Archived plans cannot be assigned, and existing memberships on them are unaffected.
   - Invalid input (e.g. VISITS without `visitLimit`, `durationDays` < 1) is rejected by the zod schema, and the API returns 400 with field errors.
3. **Ban a member.** As an admin I can ban or unban a member.
   - A banned member is denied at check-in with reason `BANNED`, and the attempt is logged.

### Front desk (STAFF)

4. **Register a member.** I can create a member with name, email, phone, photo and status.
   - A unique `memberCode` is generated: 8 characters, uppercase, no ambiguous characters (no 0/O/1/I).
   - Duplicate email shows a field error.
   - The member's QR code (which encodes `memberCode`) can be viewed and printed from the profile.
5. **Search members.** I can search by name, email, phone or code, filter by status, and page through results.
6. **Assign a membership.** I can assign an active plan to a member with a start date (default today).
   - Days are calendar days in `GYM_TIMEZONE`. `startDate` is midnight (gym time) of the start day; `endDate` = midnight `plan.durationDays` later and is exclusive. `visitsUsed` = 0, and the plan's `visitLimit` is copied onto the membership so later plan edits don't change it.
   - Rejected (409) if the member is BANNED or has a membership that hasn't ended; renew instead.
   - Expiry isn't stored by a job: a membership is expired once `endDate` has passed (`membershipState` in `src/lib/memberships.ts`).
7. **Renew a membership.** Renewing the latest membership creates a new one that starts when it ends (`endDate`), or today if it has already ended. The plan can change (defaults to the same one).
   - A member has at most one current membership plus one queued renewal.
8. **Freeze a membership.** I can freeze a running membership from today until a day (at most 365 days).
   - Status becomes FROZEN, `frozenUntil` is set, and `endDate` is extended by the length of the freeze. A queued renewal moves by the same number of days.
   - During the freeze, check-in is denied with `FROZEN`. On or after `frozenUntil` the member can check in again, and status returns to ACTIVE at that first check-in or when staff unfreeze.
   - Staff can unfreeze early. The extension is then shortened by the days not used.
9. **Manual check-in.** If the QR code fails, I can search a member at the kiosk and check them in. Method `MANUAL`, the same rules apply.
10. **Correct attendance.** I can set `checkOutAt` on an attendance record.

### Trainer

11. **View members.** I can view member profiles, their current membership and their attendance history, read-only.
12. **See who's in.** I can see today's check-ins on the dashboard.

### Member (via kiosk only)

13. **Check in by QR.** As a member I scan my QR code at the kiosk and get a clear result within about 1 second.

- Granted: a full-screen green panel with name, photo, plan, and days or visits left.
- Denied: a full-screen red panel with a plain-language reason.
- The kiosk resets to the scan screen after a few seconds.

### Kiosk (system)

14. **Validate check-in.** Every attempt goes through one pure function `evaluateCheckIn(input) → { result, denyReason? }`. Rules are checked in this order:
1. `NOT_FOUND`: no member for the code
1. `BANNED`: member status is BANNED
1. `NO_MEMBERSHIP`: no ACTIVE or FROZEN membership
1. `NOT_STARTED`: now < `startDate`
1. `EXPIRED`: now ≥ `endDate`
1. `FROZEN`: `frozenUntil` > now
1. `NO_VISITS_LEFT`: VISITS plan and `visitsUsed` ≥ `visitLimit`
1. `ALREADY_CHECKED_IN`: a GRANTED attendance exists within `CHECKIN_COOLDOWN_MINUTES`

- Unit tests cover each rule, the rule order, and the boundaries (exactly at `endDate`, exactly at the end of the cooldown).

15. **Log every attempt.** Both GRANTED and DENIED attempts are written to Attendance.

- A GRANTED attempt on a VISITS plan increments `visitsUsed` in the same transaction as the attendance insert, so two scans at once cannot both pass.
- `NOT_FOUND` attempts are stored with `memberId = null` and the code that was scanned.

### Dashboard and reports (ADMIN, STAFF)

16. **Dashboard.** Shows today's check-ins (granted and denied counts, plus a recent list), active members, and memberships expiring in the next 7 days.
17. **Attendance report.** Shows daily or monthly granted check-ins for a date range, plus peak hours (count per hour of day, in gym time), and can be exported as CSV.

- The CSV has the same rows as the on-screen report, with timestamps in ISO 8601 UTC plus a local-time column.

## Data model (Prisma)

```prisma
enum MemberStatus { ACTIVE INACTIVE BANNED }
enum PlanType { TIME VISITS }
enum MembershipStatus { ACTIVE FROZEN EXPIRED CANCELLED }
enum CheckInMethod { QR MANUAL }
enum CheckInResult { GRANTED DENIED }
enum DenyReason { NOT_FOUND BANNED NO_MEMBERSHIP NOT_STARTED EXPIRED FROZEN NO_VISITS_LEFT ALREADY_CHECKED_IN }

// User / Session / Account / Verification are Better Auth's schema (core + admin plugin), see prisma/schema.prisma.
// Relevant User fields:
model User {
  id        String    @id
  email     String    @unique
  name      String
  role      String?   // "ADMIN" | "STAFF" | "TRAINER", checked in src/lib/roles.ts (Better Auth needs a text column)
  banned    Boolean?  // "deactivated"; banning also revokes sessions
  banReason String?
  banExpires DateTime?
  recorded  Attendance[] // added in Phase 5
}

model Member {
  id          String       @id @default(cuid())
  memberCode  String       @unique
  firstName   String
  lastName    String
  email       String?      @unique
  phone       String?
  photoPath   String?      // object path in Supabase Storage, not a public URL
  status      MemberStatus @default(ACTIVE)
  notes       String?
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  memberships Membership[]
  attendance  Attendance[]
  @@index([lastName, firstName])
}

model Plan {
  id           String   @id @default(cuid())
  name         String
  type         PlanType
  durationDays Int
  visitLimit   Int?
  priceCents   Int
  archived     Boolean  @default(false)
  createdAt    DateTime @default(now())
  memberships  Membership[]
}

model Membership {
  id          String           @id @default(cuid())
  memberId    String
  planId      String
  startDate   DateTime
  endDate     DateTime
  visitLimit  Int?             // copied from the plan at assign/renew
  visitsUsed  Int              @default(0)
  status      MembershipStatus @default(ACTIVE)
  frozenUntil DateTime?
  createdAt   DateTime         @default(now())
  member      Member @relation(fields: [memberId], references: [id])
  plan        Plan   @relation(fields: [planId], references: [id])
  @@index([memberId, status])
  @@index([endDate])
}

model Attendance {
  id           String        @id @default(cuid())
  memberId     String?
  scannedCode  String?
  checkInAt    DateTime      @default(now())
  checkOutAt   DateTime?
  method       CheckInMethod
  result       CheckInResult
  denyReason   DenyReason?
  recordedById String
  member       Member? @relation(fields: [memberId], references: [id])
  recordedBy   User    @relation(fields: [recordedById], references: [id])
  @@index([memberId, checkInAt])
  @@index([checkInAt])
}
```

Notes:

- `memberId` is nullable, which differs from the brief, so that `NOT_FOUND` attempts can be logged.
- The `checkInAt` index serves the dashboard and reports.
- Membership `status` is stored, but the check-in function also checks the dates, so a membership whose status was never flipped to EXPIRED cannot grant access.
- Prisma writes every DateTime in UTC. Our own models (Phase 3+) use `@db.Timestamptz(3)` so report SQL can convert to `GYM_TIMEZONE` without guessing. Better Auth's tables keep Prisma's default `timestamp(3)`.

## Screens

| Route                | Who               | Purpose                                                            |
| -------------------- | ----------------- | ------------------------------------------------------------------ |
| `/login`             | public            | Staff sign-in                                                      |
| `/`                  | all               | Dashboard                                                          |
| `/members`           | all               | List, search, filter                                               |
| `/members/new`       | ADMIN, STAFF      | Create member                                                      |
| `/members/[id]`      | all               | Profile, QR code, memberships, attendance history; actions by role |
| `/members/[id]/edit` | ADMIN, STAFF      | Edit member                                                        |
| `/plans`             | all (edit: ADMIN) | List and edit plans                                                |
| `/attendance`        | all               | Attendance log with filters (date, result)                         |
| `/reports`           | ADMIN, STAFF      | Daily/monthly, peak hours, CSV export                              |
| `/admin/users`       | ADMIN             | Staff users and roles                                              |
| `/kiosk`             | signed-in staff   | Full-screen QR scanner, manual search, granted/denied result       |

## API routes

All input is validated with zod and every route checks the role on the server. Errors use the shape `{ error, fieldErrors? }`, with status 400 for invalid input, 401 when not signed in, 403 for the wrong role and 404 when not found.

| Method | Route                                                          | Roles                     | Purpose                                                                                         |
| ------ | -------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------- |
| *      | `/api/auth/[...all]`                                           | public                    | Better Auth handler                                                                             |
| POST   | `/api/auth/admin/{create-user,set-role,ban-user,unban-user,…}` | ADMIN                     | Staff user management (Better Auth admin plugin; role + last-admin guard in `src/lib/roles.ts`) |
| GET    | `/api/members?q&status&page`                                   | all                       | Search and list                                                                                 |
| POST   | `/api/members`                                                 | ADMIN, STAFF              | Create                                                                                          |
| PATCH  | `/api/members/[id]`                                            | ADMIN, STAFF (ban: ADMIN) | Update                                                                                          |
| POST   | `/api/members/[id]/photo`                                      | ADMIN, STAFF              | Upload photo                                                                                    |
| POST   | `/api/plans`                                                   | ADMIN                     | Create                                                                                          |
| PATCH  | `/api/plans/[id]`                                              | ADMIN                     | Update / archive                                                                                |
| POST   | `/api/members/[id]/memberships`                                | ADMIN, STAFF              | Assign                                                                                          |
| POST   | `/api/memberships/[id]/renew`                                  | ADMIN, STAFF              | Renew                                                                                           |
| POST   | `/api/memberships/[id]/freeze`                                 | ADMIN, STAFF              | Freeze `{ until }`                                                                              |
| POST   | `/api/memberships/[id]/unfreeze`                               | ADMIN, STAFF              | Unfreeze                                                                                        |
| POST   | `/api/checkins`                                                | all                       | `{ code }` (QR) or `{ memberId }` (MANUAL) → result                                             |
| GET    | `/api/attendance?from&to&result&memberId`                      | all                       | Log                                                                                             |
| PATCH  | `/api/attendance/[id]`                                         | ADMIN, STAFF              | Set `checkOutAt`                                                                                |
| GET    | `/api/dashboard`                                               | all                       | Dashboard numbers                                                                               |
| GET    | `/api/reports/attendance?from&to&groupBy=day\|month`           | ADMIN, STAFF              | Report data                                                                                     |
| GET    | `/api/reports/peak-hours?from&to`                              | ADMIN, STAFF              | Per-hour counts                                                                                 |
| GET    | `/api/reports/attendance.csv?from&to`                          | ADMIN, STAFF              | CSV export                                                                                      |

## Phases

0. Plan (this document)
1. Setup: Next.js, Tailwind, shadcn/ui, Prisma, local Postgres via docker-compose, Vitest, Playwright, CI, `.env.example`, README
2. Auth and roles: Better Auth, seed admin, route guards, user admin
3. Plans and members: CRUD, photo upload, QR code. Pages read the database directly, so there are no `GET /api/members/[id]` or `GET /api/plans` routes; add them when the kiosk needs them.
4. Memberships: assign, renew, freeze/unfreeze. Every write locks the member row (`SELECT … FOR UPDATE`) so two desks can't both pass a rule check. No cancel action yet.
5. Check-in: `evaluateCheckIn` with tests, `/api/checkins`, kiosk UI. The kiosk reads codes from a USB or handheld scanner (keyboard input), typing, or the camera (`barcode-detector`: the browser's reader where there is one, else ZXing WebAssembly copied to `public/` on install). The attendance log page and setting `checkOutAt` move to Phase 6.
6. Dashboard and reports: including CSV export
7. E2E hardening and deploy: Playwright flows, Neon, Vercel
