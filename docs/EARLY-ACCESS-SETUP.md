# GLOOZY Early Access — setup

Inkterns-style registration: sign in with X → drop Ink wallet → numbered
pass (#1–200 GTD, #201–300 FCFS waitlist) → share/download pass card.
1 X account = 1 pass, 1 wallet = 1 pass (enforced by DB unique constraints).
Admin exports the allowlist as CSV for the OpenSea mint stages.

## Pieces
- `early-access/index.html` — page (also served by GitHub Pages; shows
  "Opening soon" until the API below is live, never fake counts)
- `api/` — Vercel serverless functions: X OAuth 2.0 PKCE login, session
  cookie (HMAC, HttpOnly), register, stats, admin CSV export
- `supabase/schema.sql` — registration table, RLS locked to service role

## Activate (one time)
1. **Supabase**: create a free project → SQL editor → run
   `supabase/schema.sql`. Copy Project URL + `service_role` key
   (Settings → API). The service-role key is server-only, never public.
2. **X developer app** (console.x.com): create app, enable OAuth 2.0,
   type "Web App", website `https://gloozy.xyz`, callback URL exactly
   `https://gloozy.xyz/api/auth/callback`. Copy Client ID + Client Secret.
   Note: X API is pay-per-use — each login reads the user's profile once,
   so keep a small credit balance on the app.
3. **Vercel**: import this GitHub repo as a project, add the env vars from
   `.env.example` (generate `SESSION_SECRET` and `ADMIN_KEY` as long random
   strings), deploy, then attach domain `gloozy.xyz` to the Vercel project
   (DNS moves from GitHub Pages to Vercel; the static site keeps working
   because Vercel serves the same files plus `/api/*`).
4. Open `https://gloozy.xyz/early-access/` — counter shows the real DB
   count and "Sign in with X" goes live.

## Run it
- Change cap/GTD split: env `EARLY_ACCESS_CAP`, `EARLY_ACCESS_GTD_SPOTS`.
- Close registration early: set `EARLY_ACCESS_CAP` to the current count.
- Export allowlist:
  `curl -H "x-admin-key: $ADMIN_KEY" https://gloozy.xyz/api/export -o gloozy-early-access.csv`
  Rows #1–200 go to the GTD stage, #201–300 to FCFS.
- Check a registration: the user signs in with the same X account and
  sees their pass again.
