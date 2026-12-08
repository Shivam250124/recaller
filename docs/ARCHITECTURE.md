# Architecture — Recallr

## Overview

Recallr is a private DSA revision & roadmap manager built as a React + TypeScript SPA on Vite, backed by Supabase (Auth, Postgres with RLS, PostgREST, and a Deno Edge Function for FSRS scheduling).

## Locked Stack

- **Node.js**: `>=24` (`.nvmrc` = `24`; verified locally on `v25.2.1`)
- **Frontend**: React 18, TypeScript 5 (`strict: true`, `noUncheckedIndexedAccess: true`), Vite 5
- **Routing**: React Router v6
- **Server State**: TanStack Query v5 (`staleTime: 30_000`)
- **Forms & Validation**: React Hook Form + Zod
- **Styling & UI**: Tailwind CSS 3, CSS custom properties in `src/styles/tokens.css`, Radix-based shadcn/ui primitives, `lucide-react`
- **Charts**: Recharts (with accessible `<table>` alternatives)
- **Scheduler**: `ts-fsrs@6.0.1` (pinned exact; async `DefaultScheduler({ desiredRetention })`)
- **Dates**: `date-fns` + `date-fns-tz`
- **Testing**: Vitest + React Testing Library + jsdom; Playwright for E2E; `vitest.integration.config.ts` for Supabase integration tests

## Security & Data Ownership

- Every user-owned table has RLS enabled and scoped to `(select auth.uid())`.
- `user_question_progress` and `review_history` are read-only for `authenticated` via PostgREST, except a column-level `UPDATE (status)` grant on `user_question_progress`.
- All scheduler writes flow through `POST /functions/v1/submit-review`, which verifies the JWT, runs `ts-fsrs`, and calls `rpc('apply_review', ...)` once inside a single `plpgsql` `SECURITY DEFINER` transaction.

## Phase 0 Smoke Test & Environment Audit

- Workspace `/Users/apple/Desktop/DSA_Space_Repetition` started empty.
- `node` (`v25.2.1`), `npm` (`11.6.2`), `git` (`2.49.0`), and `brew` are installed.
- `docker` (or OrbStack/Colima/Podman) and `supabase` CLI are not installed in this environment.
- `ts-fsrs@6.0.1` was verified via npm registry; `DefaultScheduler` async API is used in `supabase/functions/_shared/fsrs.ts` and tested under Node/Vitest. Deno Edge Runtime execution requires Docker + Supabase CLI (`supabase functions serve`) and is documented in `docs/TEST-REPORT.md` and `docs/OWNER-ACTIONS.md`.
