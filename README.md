# Gym Attendance

Member check-in and attendance tracking for a single gym: members, plans, memberships, a QR code check-in kiosk, a dashboard and reports. See [docs/PLAN.md](docs/PLAN.md) for scope, the data model and the roadmap.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Prisma 7 + PostgreSQL · Vitest · Playwright

## Prerequisites

- Node.js 24 and npm
- A PostgreSQL database: either [Docker Desktop](https://www.docker.com/products/docker-desktop/) for the local `docker-compose.yml`, or a free [Neon](https://neon.tech) / Supabase database

## Setup

```bash
npm install                 # also runs `prisma generate`
cp .env.example .env        # then edit values if needed
docker compose up -d        # start local Postgres (skip if using Neon/Supabase)
npm run db:migrate          # apply migrations (once models exist, from Phase 2)
npm run dev                 # http://localhost:3000
```

Using Neon or Supabase: put their connection string in `DATABASE_URL` in `.env` and skip `docker compose`.

First-time Playwright setup: `npx playwright install chromium`.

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

## Conventions

- Timestamps are stored in UTC. `GYM_TIMEZONE` is used only to compute day boundaries and display times.
- All API input is validated with zod, and roles are checked on the server for every route.
- Never commit `.env`. Keep `.env.example` up to date when adding variables.

CI (`.github/workflows/ci.yml`) runs lint, format check, typecheck, unit tests and E2E tests on every push.
