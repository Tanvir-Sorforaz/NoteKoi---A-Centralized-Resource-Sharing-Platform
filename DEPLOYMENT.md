# Deploying NoteKoi

NoteKoi deploys as **two Vercel projects** from this repository plus managed
PostgreSQL and Redis. The Android app is distributed as an APK and points at the
same API deployment.

## Hosting map

| What | Where | Notes |
|---|---|---|
| Web app (Next.js) | Vercel project **notekoi-web** | Root Directory `apps/web` |
| REST API (Express) | Vercel project **notekoi-api** | Root Directory `apps/api`, one Node.js Function |
| PostgreSQL | Managed provider (Neon, Supabase, …) | Use the **pooled** URL at runtime; direct URL for migrations |
| Redis | Managed provider over TLS (Upstash, …) | `rediss://` URL; used for OTP, denylist, refresh tokens, upload sessions, rate limits |
| File bytes | Google Drive | `STORAGE_PROVIDER=GOOGLE_DRIVE` is enforced in production |
| Email | SMTP provider | Required in production by config validation |
| Android app | APK distribution | `API_BASE_URL` points at the API domain |

Put the API on `api.example.com` and the web app on `app.example.com`.
Choose the Vercel Function region in the same region as the database and Redis
instance (for example Mumbai or Singapore for a Bangladesh-based audience).

## Package management and build

- **npm** is the only package manager. The root `package-lock.json` covers both
  workspaces; do not add a `pnpm-lock.yaml` or `pnpm-workspace.yaml`.
- Node **24.x** is pinned in `package.json` `engines.node` for the root, `apps/web`
  and `apps/api`.
- `apps/api` generates the Prisma client in `postinstall` and in its Vercel
  Build Command (`apps/api/vercel.json`), because `apps/api/generated/` is
  gitignored.
- `apps/api/src/app.ts` default-exports the Express app (serverless entry).
  `apps/api/src/server.ts` is only for local/long-running hosting and is not
  used by Vercel.
- The repository root has `vercel.json` + `app.mts` so a project rooted at the
  repository deploys only the API; prefer Root Directory `apps/api` when
  possible to avoid installing the web workspace dependencies.

## Vercel project: notekoi-api

1. Import the repository, set **Root Directory** to `apps/api`.
2. Framework Preset: **Express**. Node.js Version: **24.x**.
3. Build Command: `npm run db:generate` (also set in `apps/api/vercel.json`).
4. Add the following Production environment variables.

If you cannot change the Root Directory, the repository root also ships a
backend-only Vercel entry: `vercel.json` (Express, build command
`npm run db:generate`) and `app.mts` (re-exports `apps/api/src/app.ts`). With the
Root Directory left empty, Vercel builds only this Express Function rather than
the Next.js app, though npm still installs all workspaces. Do not point a
repository-root project at the web app; create a separate project with Root
Directory `apps/web` for that.

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `WEB_ORIGIN` | `https://app.example.com` (exact web origin, no trailing slash) |
| `DATABASE_URL` | pooled PostgreSQL URL, e.g. `postgresql://…?sslmode=require` |
| `REDIS_URL` | TLS Redis URL, `rediss://…` |
| `JWT_SECRET` | random string, at least 32 characters |
| `JWT_EXPIRES_IN` | e.g. `2h` |
| `SMTP_HOST` | SMTP host |
| `SMTP_PORT` | `587` or `465` |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `MAIL_FROM` | e.g. `NoteKoi <no-reply@example.com>` |
| `STORAGE_PROVIDER` | `GOOGLE_DRIVE` |
| `GOOGLE_DRIVE_CLIENT_ID` | OAuth client ID |
| `GOOGLE_DRIVE_CLIENT_SECRET` | OAuth client secret |
| `GOOGLE_DRIVE_REFRESH_TOKEN` | OAuth refresh token |
| `GOOGLE_DRIVE_ROOT_FOLDER_ID` | Drive folder ID for uploaded files |
| `MAX_UPLOAD_MB` | `50` (up to `200`) |
| `UPLOAD_TOKEN_TTL_SECONDS` | `300` |
| `SEED_PASSWORD` | random 12+ characters (required by production config validation) |
| `ANDROID_CLIENT_SECRET` | must match the secret compiled into the Android build |

Do **not** set `RATE_LIMIT_DISABLED` or `TEST_DATABASE_URL` in production.
`PORT` and `GOOGLE_DRIVE_API_BASE_URL` can be left to their defaults.

### Creating the first Platform Admin

`npm run db:seed` refuses to run when `NODE_ENV=production`, so production needs a
controlled one-off bootstrap (for example a temporary script run with production
`DATABASE_URL` and `NODE_ENV=development`, then deleted) that inserts the first
user and `PLATFORM_ADMIN` role through Prisma. Do this once after migrations.

## Vercel project: notekoi-web

1. Import the same repository, set **Root Directory** to `apps/web`.
2. Framework Preset: **Next.js**. Node.js Version: **24.x**.
3. Leave Build and Output settings at their defaults.
4. Add the following environment variables (Production, and Preview if used).

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `/api/v1` (keep relative) |
| `API_PROXY_TARGET` | `https://api.example.com` |
| `NEXT_PUBLIC_UPLOAD_API_URL` | leave empty |
| `NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS` | unset or `false` |

`API_PROXY_TARGET` is read when `next.config.ts` is evaluated, so changing it
requires a redeploy. `NEXT_PUBLIC_*` values are also baked at build time.

When you attach or change custom domains, update `API_PROXY_TARGET` on the web
project and `WEB_ORIGIN` on the API project, then redeploy both.

### Preview deployments

Cookies rely on the same-origin Next.js rewrite and `WEB_ORIGIN` is a single exact
origin, so Vercel Preview URLs do not work against the production API out of the
box. Either test with a dedicated staging domain and staging database/Redis, or
disable API preview deployments. Do not run migrations from preview builds.

## Uploads and Vercel limits

- Vercel Functions accept request bodies up to **4.5 MB** (larger limits are
  plan/feature-gated and still below 50 MB).
- With `STORAGE_PROVIDER=GOOGLE_DRIVE`, uploads use `DIRECT_DRIVE`: the browser or
  Android app receives a resumable Google Drive session from the API and sends
  the file bytes straight to Google Drive, so the limit does not apply.
- The multipart fallback (`POST /api/v1/resources`, `/:id/versions`) buffers the
  file in the function and will reject files over the platform body limit. Do
  not point `NEXT_PUBLIC_UPLOAD_API_URL` at a Vercel deployment expecting larger
  multipart uploads to work.
- Downloads stream through the API function, so they are not bound by the 4.5 MB
  response limit, but they are bounded by the function duration (300 s on Hobby,
  up to 800 s on Pro).

## Database migrations

Run migrations with a direct database connection, outside the Vercel build:

```bash
DATABASE_URL="<direct-url>" npm run db:deploy --workspace=@repo/api
```

Recommended order for every release: migrate first (backward-compatible SQL),
then deploy the API, then the web app. The initial deploy order is:

1. Provision PostgreSQL and Redis, run `db:deploy`, create the first Platform Admin.
2. Deploy `notekoi-api`; check `https://api.example.com/health` reports
   `database: ok` and `redis: ok`.
3. Deploy `notekoi-web` with `API_PROXY_TARGET` set to the API domain.
4. Attach custom domains and update `WEB_ORIGIN` / `API_PROXY_TARGET`, then redeploy.

For CI, run `db:deploy` in a separate job with a `DIRECT_DATABASE_URL` secret
before promoting the production deployment.

## Verification checklist

- Register, receive the OTP email, verify, then log in; the auth cookie must be
  set for the web origin through the `/api` rewrite.
- Refresh and logout work (Redis-backed rotation and denylist).
- Rate limiting returns `429` with the real client IP (`trust proxy` is set to one
  hop in `apps/api/src/app.ts`).
- Upload a small file and a 40–49 MB file; both should use `DIRECT_DRIVE` and
  return no `413`.
- Download a 50 MB resource and confirm streaming completes.
- Protected Android downloads succeed with `ANDROID_CLIENT_SECRET`; browser
  downloads are refused for protected resources.
- Deleting a resource removes its Google Drive file.
- Logs show no Prisma connection or Redis errors under concurrent traffic.
