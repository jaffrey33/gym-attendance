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
- Each run leaves test users, plans and members (`E2E …`, `…@gym.test`) in the database. **Never point `test:e2e` at the production database**; use the dev Supabase project or local Docker. For production, use the read-only `npm run test:smoke` (see Deploy).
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

## Deploy (Vercel + Supabase)

Two Supabase projects keep test data out of live data:

| Supabase project | Used by                                             |
| ---------------- | --------------------------------------------------- |
| **production**   | Vercel Production only                              |
| **dev**          | local `npm run dev`, E2E tests, and Vercel Previews |

**1. Production Supabase project** (region: Tokyo, `ap-northeast-1`, next to the Vercel functions in `hnd1`)

1. Create the project. Project Settings → Data API: turn the Data API **off**.
2. Storage: create a **private** bucket named `member-photos`.
3. From Connect, copy the **Transaction pooler** string (port 6543) and the **Session pooler** string (port 5432).

**2. Vercel project**

1. Add New → Project → import the GitHub repo. Framework: Next.js. Leave the build command alone; `vercel.json` sets it.
2. Settings → Environment Variables. Paste values straight into Vercel; never commit them or send them in chat.

| Variable                    | Production                    | Preview                      |
| --------------------------- | ----------------------------- | ---------------------------- |
| `DATABASE_URL`              | prod transaction pooler, 6543 | dev transaction pooler, 6543 |
| `DIRECT_URL`                | prod session pooler, 5432     | (not needed)                 |
| `BETTER_AUTH_SECRET`        | a new random secret           | a different random secret    |
| `SUPABASE_URL`              | prod project URL              | dev project URL              |
| `SUPABASE_SERVICE_ROLE_KEY` | prod secret key               | dev secret key               |
| `GYM_TIMEZONE`              | `Asia/Manila`                 | `Asia/Manila`                |
| `CHECKIN_COOLDOWN_MINUTES`  | `60`                          | `60`                         |

Leave `BETTER_AUTH_URL` unset on Vercel: each deployment signs in on its own URL. If you add a custom domain, set `BETTER_AUTH_URL=https://your-domain` for Production.

3. Deploy. Production builds run `prisma migrate deploy` against `DIRECT_URL` first; Preview builds never migrate.

**3. First admin** (once, from your machine, against production):

1. Create `.env.production.local` (git ignores every `.env*` file) with three lines: `DATABASE_URL` = the prod session pooler string (5432), `SEED_ADMIN_EMAIL`, and a strong `SEED_ADMIN_PASSWORD`. A file keeps the password out of your shell history.
2. Run the seed with that file:

```powershell
$env:DOTENV_CONFIG_PATH=".env.production.local"; npm run db:seed; Remove-Item Env:DOTENV_CONFIG_PATH
```

3. Sign in on the production URL, then delete `.env.production.local`.

**4. Check the deployment**

```powershell
$env:SMOKE_URL="https://<your-app>.vercel.app"; npm run test:smoke
```

It only reads: sign-in redirects, security headers, and 401s from the API.

**Backups:** Supabase's free plan keeps no point-in-time backups. On the free plan, export regularly (Database → Backups, or `pg_dump` with the session pooler string); on Pro, daily backups are included.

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
| `npm run test:smoke`              | Read-only checks; `SMOKE_URL` or else the local dev server  |
| `npm run db:migrate`              | `prisma migrate dev`                                        |
| `npm run db:seed`                 | Create the first admin                                      |

## Conventions

- Timestamps are stored in UTC. `GYM_TIMEZONE` is used only to compute day boundaries and display times.
- All API input is validated with zod, and roles are checked on the server for every route.
- Never commit `.env`. Keep `.env.example` up to date when adding variables.

CI (`.github/workflows/ci.yml`) runs lint, format check, typecheck, unit tests and E2E tests on every push.
