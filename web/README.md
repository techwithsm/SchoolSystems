# School Systems Directory: web app

This is a Next.js 16 app (App Router, TypeScript, Tailwind) with a Supabase backend. The database schema lives in `../supabase/`.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the project URL, the anon key and the service_role key. You'll find them under Supabase → Project Settings → API Keys.
3. Apply the migrations from the repo root: `supabase db push`
4. Create an admin:
   - Go to Supabase → **Authentication → Users → Add user** and enter an email and password, with "Auto confirm" ticked.
   - Then in the **SQL Editor**:
     ```sql
     insert into core.admin_users (user_id, email)
     select id, email from auth.users where email = 'you@example.com';
     ```
5. `npm run dev`, then open http://localhost:3000/admin and sign in.

## Data sync

On `/admin`, choose the sources you want, then:
- **Preview changes** shows what would be inserted, updated or flagged, and writes nothing.
- **Sync data** fetches the data and writes it to Supabase. Each run is logged in `core.sync_runs`.

Sources, data-file formats and how to add a new source: [data/README.md](data/README.md).

The same sync from the command line (maintainers only; uses `.env.local`):

```bash
npm run sync                     # preview all sources
npm run sync -- world_bank       # preview one source
npm run sync -- --apply          # write
npm run sync -- --apply mx_sep --no-website-check   # skip the automatic website check
```

### Website check runs automatically

Every sync that loads institutions is followed by **Data quality: check websites & find phone numbers**. New and changed addresses are checked first.
- **Admin page:** the check uses the time left in the run (about 5 minutes in total).
- **Command line:** the check runs for up to 4 hours (`WEBSITE_CHECK_SECONDS`, default 14400). Press Ctrl+C to stop; it continues where it left off next time.

Public profiles show a website only after it has passed the check.

### Running in the cloud (GitHub Actions)

Long runs (the full website check takes hours) run on GitHub, not on your PC. The workflow is `.github/workflows/data-sync.yml`.

- **Every night** (02:00 IST) it runs the website check. It stops early once nothing is due.
- **On demand:** go to GitHub, then **Actions**, then **Data sync**, then **Run workflow**. Choose the sources (for example `dq_websites` or `us_ipeds mx_sep`) and the maximum hours.
- **One-time setup:** go to GitHub, then **Settings**, then **Secrets and variables**, then **Actions**, then **New repository secret**. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.

## Code map

```
src/
  proxy.ts                   refreshes the Supabase session cookie
  lib/env.ts                 environment variables
  lib/auth.ts                getAdminCheck / requireAdmin
  lib/supabase/server.ts     client as the signed-in user (RLS applies)
  lib/supabase/admin.ts      service_role client (server only, bypasses RLS)
  lib/sync/
    runner.ts                runSync: lock, run sources, log to core.sync_runs
    registry.ts              list of sources shown on /admin
    upsert.ts                syncRows: diff-based insert/update, dry-run aware
    citations.ts             core.sources / core.record_sources helpers
    profile-facts.ts         statistics writer with conflict rules
    http.ts, csv.ts, ids.ts  fetch with retry, CSV parser, stable ids
    sources/                 country-files, local-csv, world-bank, unesco-uis
  app/admin/                 admin page, Sync panel, server actions
  app/login/                 email + password sign-in
data/
  countries/*.json           researched country data
  stats/*.csv                any other local statistics
```

## Security notes

- The `service_role` key is only read in `src/lib/supabase/admin.ts`. That file imports `server-only`, so the build fails if it ever ends up in browser code.
- Every Server Action calls `requireAdmin()` itself. Hiding the button isn't a security boundary.
- `core.admin_users` and `core.sync_runs` aren't publicly readable. RLS lets an admin read only their own admin row and the sync history.
