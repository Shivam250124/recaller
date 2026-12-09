# Test Report — Recallr

## Executed Suites

- **Lint (`npm run lint`)**: Passed (0 errors, 2 fast-refresh warnings).
- **Typecheck (`npm run typecheck`)**: Passed (0 errors).
- **Unit & Component Tests (`npm run test`)**: Passed — **10 test files, 28 tests passed** (81.32% overall statement coverage on `features/importer`, `features/reviews`, and `lib`; `features/reviews`: 84.86%, `lib`: 82.63%, `features/importer`: 79.10%).
- **Production Build (`npm run build`)**: Passed — `dist/` generated, `dist/_redirects` verified (`/* /index.html 200`), initial JS chunks total **220.75 KB gzip** (`vendor` 67.52 KB + `supabase` 60.68 KB + `query` 12.71 KB + `index` 79.84 KB), under the 250 KB gzip budget.
- **Playwright E2E (`npm run test:e2e`)**: **5 passed, 3 skipped** (public routes `/`, `/login`, `/signup`, `/forgot-password` passed axe-core zero serious/critical violations and 360px no-horizontal-overflow checks, plus `/app/today` auth redirect).

## Not Executed / Skipped (Environment Constraints)

- **Integration Tests (`npm run test:integration`)**: 4 files (5 tests) in `tests/integration/` (`rls.spec.ts`, `review.spec.ts`, `queue.spec.ts`, `analytics.spec.ts`) were **skipped** because Docker and Supabase CLI are not installed in this environment (`supabase start` could not run).
- **Live Authenticated E2E (`import.spec.ts`, `review-journey.spec.ts`, `isolation.spec.ts`)**: 3 tests **skipped** (`E2E_LIVE` requires a running local Supabase stack).
- **Deno Edge Function Live Smoke Test (`supabase functions serve submit-review`)**: **Not executed** (requires Docker + Supabase CLI). `ts-fsrs@6.0.1` `DefaultScheduler` async scheduling was verified via Vitest (`src/features/reviews/fsrs.test.ts`).
