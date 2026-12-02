# Gym Attendance

Member check-in and attendance tracking for a single gym: members, plans, memberships, a QR code check-in kiosk, a dashboard and reports. See [docs/PLAN.md](docs/PLAN.md) for scope, the data model and the roadmap.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Prisma 7 + PostgreSQL · Vitest · Playwright

## Prerequisites

- Node.js 24 and npm
- A PostgreSQL database: either [Docker Desktop](https://www.docker.com/products/docker-desktop/) for the local `docker-compose.yml`, or a free [Neon](https://neon.tech) / Supabase database

## Setup

```bash
npm install                 # also runs `prisma generate`
cp .env.example .env        # then set BETTER_AUTH_SECRET and SEED_ADMIN_PASSWORD
docker compose up -d        # start local Postgres (skip if using Neon/Supabase)
npm run db:migrate          # apply migrations
npm run db:seed             # create the first admin from SEED_ADMIN_* (skipped if one exists)
npm run dev                 # http://localhost:3000, sign in as SEED_ADMIN_EMAIL
```

Generate `BETTER_AUTH_SECRET` with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.

**Using Supabase:**

- Set `DATABASE_URL` to the **Session pooler** string (port 5432) and skip `docker compose`. The direct string is IPv6-only, and the transaction pooler breaks migrations.
- Turn off Supabase's Data API. Our auth tables live in `public`.
- **Member photos (optional):**
  - In Storage, create a **private** bucket named `member-photos`.
  - Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env`, from Project Settings → API.
  - The key stays on the server. Photos are shown through 10-minute signed URLs.
  - Without these variables, photo upload is hidden.

**E2E tests:**

- The admin signs in once, in `e2e/auth.setup.ts`. Other roles get their sessions through admin impersonation, because sign-in is rate limited in production builds.
- The tests expect the seeded admin to be the only admin, because they check the last-admin guard.
- Each run leaves test users, plans and members (`E2E …`, `…@gym.test`) in the database.
- The photo test runs only when `SUPABASE_SERVICE_ROLE_KEY` is set.
- To run against a production build on another port: `$env:CI='1'; $env:PORT='3100'; $env:BETTER_AUTH_URL='http://localhost:3100'; npm run test:e2e`. `BETTER_AUTH_URL` must match the port, or sign-in fails with "Invalid origin".

First-time Playwright setup: `npx playwright install chromium`.

## Kiosk

Open `/kiosk` on the front-desk device while signed in as staff. It accepts:

- a USB or handheld QR scanner (it types the code and presses Enter; the code field keeps focus)
- a typed member code
- the device camera ("Use camera"), or a name search ("Find by name")

The camera fallback loads `public/zxing_reader.wasm`, which `npm install` copies from `zxing-wasm`.

Run the kiosk in the browser's kiosk mode (for example `chrome --kiosk https://your-app/kiosk`) so members can't leave the page and reach the staff app.

## Scripts

| Script                            | What it does                                                |
| --------------------------------- | ----------------------------------------------------------- |
| `npm run dev`                     | Dev server                                                  |
| `npm run build` / `start`         | Production build / serve                                    |
| `npm run lint`                    | ESLint                                                      |
| `npm run format` / `format:check` | Prettier write / check                                      |
| `npm run typecheck`               | `tsc --noEmit`                                              |
| `npm test`                        | Vitest unit tests (`src/**/*.test.ts`)                      |
| `npm run test:e2e`                | Playwright E2E tests (`e2e/`); starts the dev server itself |
| `npm run db:migrate`              | `prisma migrate dev`                                        |
| `npm run db:seed`                 | Create the first admin                                      |

## Conventions

- Timestamps are stored in UTC. `GYM_TIMEZONE` is used only to compute day boundaries and display times.
- All API input is validated with zod, and roles are checked on the server for every route.
- Never commit `.env`. Keep `.env.example` up to date when adding variables.

CI (`.github/workflows/ci.yml`) runs lint, format check, typecheck, unit tests and E2E tests on every push.
