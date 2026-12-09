# Final Report — Recallr (v3.0)

## 1. Build status

- [x] **Phase 0: Audit & bootstrap**
- [x] **Phase 1: Foundation**
- [x] **Phase 2: Authentication**
- [x] **Phase 3: Database & security**
- [x] **Phase 4: Roadmaps**
- [x] **Phase 5: Importer**
- [x] **Phase 6: Questions**
- [x] **Phase 7: FSRS & reviews**
- [x] **Phase 8: Daily tasks**
- [x] **Phase 9: Analytics & dashboard**
- [x] **Phase 10: Hardening**
- [x] **Phase 11: Deployment prep**

## 2. Architecture decisions

- **Toolchain (`DEC-001`)**: Pinned `ts-fsrs` to `6.0.1` exact and configured `.nvmrc` = `24` (verified on Node `v25.2.1`).
- **Environment (`DEC-002`)**: Docker and Supabase CLI are not installed in this workspace environment; all SQL migrations, Edge Functions, TypeScript types, and integration/E2E suites are authored in full and ready to execute once Docker + Supabase CLI are available.
- **Styling (`DEC-003`)**: Design tokens live in `src/styles/tokens.css` and are consumed via `tailwind.config.ts`.
- **Database Types (`DEC-004`)**: `src/types/database.types.ts` mirrors `supabase/migrations/001_core.sql`–`004_indexes.sql` and can be regenerated via `npm run db:types` when local Supabase is running.

## 3. Dependency changes

- `ts-fsrs`: pinned exact to `6.0.1` per Section 8.1.
- `@types/node`: added as a devDependency for Vitest/Playwright config and integration test typing.
- `globals`: pinned to `^15.14.0` (matching ESLint 9 flat config compatibility).

## 4. ts-fsrs version

- **Installed version**: `ts-fsrs@6.0.1`
- **Runtime confirmed**: Node `v25.2.1` (Vitest unit test `src/features/reviews/fsrs.test.ts` passed for all 4 ratings using async `DefaultScheduler({ desiredRetention: 0.9 })`; note that ts-fsrs v6 returns `result.card.dueAt`, `result.card.scheduledDays`, and `result.revlog`, which both the unit test and `supabase/functions/submit-review/index.ts` use).
- **Deno Edge Runtime**: Not executed locally (requires Docker + Supabase CLI); `supabase/functions/_shared/fsrs.ts` uses `npm:ts-fsrs@6.0.1` with isolate-level scheduler caching.
- **FSRS model version**: `FSRS-6` (recorded in `fsrs_model_version` on every write).

## 5. Test results

- `npm run lint`: 0 errors (2 fast-refresh warnings).
- `npm run typecheck`: 0 errors.
- `npm run test`: **10 files, 28 tests passed**; statement coverage: 81.32% overall (`features/reviews` 84.86%, `lib` 82.63%, `features/importer` 79.10%). Coverage report: `coverage/index.html`.
- `npm run test:integration`: **4 files, 5 tests skipped** (requires running local Supabase stack).
- `npm run test:e2e`: **5 passed, 3 skipped** (public route accessibility via axe-core, 360px responsive layout, and `/app/today` auth redirect passed; authenticated E2E suites skipped pending live Supabase).

## 6. Security confirmation

- RLS is enabled on all 9 tables in `supabase/migrations/002_rls.sql`, scoped to `(select auth.uid())`.
- `INSERT`, `UPDATE`, and `DELETE` on `user_question_progress` and `review_history` are revoked from `authenticated`, with only `UPDATE (status)` granted on `user_question_progress`.
- `apply_review` and `resolve_or_create_question` are `SECURITY DEFINER` with `set search_path = ''`, executable only by `service_role`.
- Note: Live execution of `tests/integration/rls.spec.ts` against Postgres could not run in this environment because Docker/Supabase CLI is absent; see `docs/TEST-REPORT.md`.

## 7. Owner actions remaining

See `docs/OWNER-ACTIONS.md` for copy-pasteable commands:

1. Install Docker + Supabase CLI locally if running `npm run db:start && npm run db:reset && npm run test:integration`.
2. Create a hosted Supabase project, run `supabase link --project-ref <ref> && supabase db push`.
3. Deploy the Edge Function: `supabase functions deploy submit-review --no-verify-jwt=false`.
4. Configure Auth email provider, Site URL, and Redirect URLs.
5. Create a Cloudflare Pages project (`npm run build`, output `dist`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_APP_URL`).
6. Run the two-user RLS matrix against the hosted project and check Supabase Security Advisor.

## 8. Known limitations

- `UserInputResolver` is the only problem resolver in V1; ID-only or title-only inputs are stored with `metadata_source = 'user_input'` and an `unverified` badge until a LeetCode URL is linked.
- Local Postgres/Deno runtime verification was not executed in this environment due to missing Docker/Supabase CLI.
