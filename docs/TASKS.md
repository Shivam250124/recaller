# Recallr — Build Tasks

- [x] **Phase 0: Audit & bootstrap** — Workspace audit, docs, `.nvmrc`, Supabase CLI check, `ts-fsrs` smoke test (`ts-fsrs@6.0.1` verified under Node v25.2.1; Docker/Supabase CLI noted as absent in environment)
- [x] **Phase 1: Foundation** — Vite + React + TS strict, Tailwind + tokens, router, app shell, error boundary, 404, landing page, ESLint/Prettier, Vitest + Playwright, CI workflow
- [x] **Phase 2: Authentication** — Supabase client, session provider, signup, login, logout, forgot/reset password, auth callback, `ProtectedRoute` with `redirectTo`
- [x] **Phase 3: Database & security** — Migrations (`001_core.sql`, `002_rls.sql`, `003_rpcs.sql`, `004_indexes.sql`), triggers, RLS policies, grants/revokes, `seed.sql`, generated types, `rls.spec.ts`
- [x] **Phase 4: Roadmaps** — Roadmap list, create, detail, edit, archive, delete; topic CRUD; keyboard/button reordering via `reorder_topics` and `reorder_questions` RPCs
- [x] **Phase 5: Importer** — Deterministic parser, classification, resolver, preview editor, `save_imported_roadmap` RPC, importer fixtures and unit tests
- [x] **Phase 6: Questions** — Canonical resolve/create, membership add/remove, question detail, notes, per-question history, private-to-shared URL upgrade
- [x] **Phase 7: FSRS & reviews** — `_shared/fsrs.ts`, `submit-review` Edge Function, `apply_review` RPC, record-attempt dialog, `review.spec.ts`
- [x] **Phase 8: Daily tasks** — `get_daily_queue`, Today page, workload modes, Bare Minimum, completed-today, `queue.spec.ts`
- [x] **Phase 9: Analytics & dashboard** — Dashboard widgets, `get_analytics`, charts with table alternatives, streaks, `analytics.spec.ts`
- [x] **Phase 10: Hardening** — Accessibility pass (axe), responsive pass (360px/1440px), error/empty/loading states, bundle budget (<250 KB gzip), E2E suites
- [x] **Phase 11: Deployment prep** — Production build, `public/_redirects`, env docs, deploy commands, `OWNER-ACTIONS.md`, `FINAL-REPORT.md`
