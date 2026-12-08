# Owner Actions Required

The following steps require your local Docker/Supabase setup or private cloud accounts (Supabase, GitHub, Cloudflare Pages):

## 1. Local Supabase Verification (Optional if deploying directly)

1. Install Docker Desktop (or OrbStack/Colima) and Supabase CLI (`brew install supabase/tap/supabase`).
2. Start local stack and run integration tests:
   ```bash
   npm run db:start
   npm run db:reset
   npm run db:types
   npm run fn:serve
   npm run test:integration
   ```

## 2. Hosted Supabase Setup

1. Create a Supabase project in the Supabase Dashboard and note your `<project-ref>`.
2. Link and push migrations:
   ```bash
   supabase link --project-ref <project-ref>
   supabase db push
   ```
3. Deploy the `submit-review` Edge Function (with JWT verification enabled):
   ```bash
   supabase functions deploy submit-review --no-verify-jwt=false
   ```
4. Confirm Email provider is enabled in Supabase Auth settings (used for signup & password reset).
5. Add your deployed Cloudflare Pages URL to Supabase Auth **Site URL** and **Redirect URLs** (`https://<your-site>.pages.dev/auth/callback`, `https://<your-site>.pages.dev/reset-password`).
6. Run the integration suite against the hosted project or `supabase db test` to verify two-user RLS isolation.
7. Enable Supabase **Security Advisor** and resolve any findings rated High.

## 3. Cloudflare Pages Deployment

1. Connect your GitHub repository to Cloudflare Pages.
2. Set build command: `npm run build`
3. Set build output directory: `dist`
4. Set environment variables (from Supabase Connect dialog — use **publishable** key only, never secret key):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `VITE_APP_URL`
5. Note on Free Tier Limits (verify at deploy time): Supabase free tier provides 500 MB database, 50,000 MAU, and 2 GB Edge Function invocations.
