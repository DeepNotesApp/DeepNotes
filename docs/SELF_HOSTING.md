# Hosting DeepNotes

DeepNotes runs on Cloudflare Workers and one Postgres database. This is what production runs, and what `bash e2e/run.sh` tests (in workerd, with Docker).

| Piece | What it is | Notes |
|---|---|---|
| Web client | Static files (`apps/client/dist/static`) served by Workers static assets | section 3 |
| `apps/app-worker` | HTTP API (tRPC), the multi-step WebSockets, the Stripe webhook | Hyperdrive in front of Postgres |
| `apps/realtime-worker` | Realtime hub (one Durable Object per shard) | its LISTEN connection needs `POSTGRES_DIRECT_URL` |
| `apps/collab-worker` | Collaboration (one Durable Object per page) | |
| `apps/scheduler-worker` | Clean-up jobs (cron triggers) | |
| Postgres 15+ | All persistent data | Neon, Supabase, Aiven, Render, RDS, your own |

There is no Redis: every backend is `postgres` (or `none` for the data cache), set in each `wrangler.jsonc`. The Redis code paths still exist in the data layer and are only exercised by `scripts/test-integration.sh`. The Node servers and their Dockerfiles were removed; see git history before this change if you need them.

Status: tested in workerd with Docker, and in production on a real Cloudflare account. Not tested against any other host.

## 1. Settings

Copy `template.env` to `.env` (or set the same names in your host). Every service reads the same names.

- **Secrets:** `ACCESS_SECRET`, `REFRESH_SECRET`, `USER_EMAIL_SECRET` and every `*_ENCRYPTION_KEY` must be replaced with your own random values (the 32-byte keys are base64). Losing or changing an encryption key makes the data it protects unreadable, so back them up.
- **URLs:** `CLIENT_URL`, `APP_SERVER_URL`, `REALTIME_SERVER_URL` and `COLLAB_SERVER_URL` are the public URLs. The client has them built in (section 2), so a change needs a rebuild.
- **Postgres:** set `POSTGRES_URL` (the connection string your provider gives you), or the separate `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DATABASE`. `POSTGRES_SSL` is on unless set to `false`. Set `POSTGRES_POOL_MAX` low (for example 3) on plans with few connections: each Worker isolate opens its own pool.
- **Locks:** `LOCK_BACKEND=redis` (default) or `postgres`. Postgres locks create a small `locks` table by themselves, so the database user needs `CREATE` rights.
- **Page updates:** `PAGE_UPDATES_BACKEND=redis` (default) buffers edits in Redis and saves them to Postgres every few seconds. `postgres` saves every edit at once and needs no Redis for them, at the cost of one database write per edit. Set it the same on every Worker, and don't switch a running system without draining first: edits still in the Redis buffer would not be read afterwards.
- **Data cache:** `DATA_CACHE_BACKEND=redis` (default) keeps a copy of frequently read data (roles, plans, sessions) in Redis. `none` skips it: every read that misses the in-process cache goes to Postgres, mostly primary-key lookups. Set it the same on all services. Hot fields still use the in-process cache, so it is a latency cost, not a correctness one; it was not measured under load.
- **Rate limits:** `RATE_LIMIT_BACKEND=redis` (default) or `postgres`. Postgres keeps login-attempt, demo, e-mail-code and look-up counters in a `rate_limits` table that creates itself.
- **Messaging:** `PUBSUB_BACKEND=redis` (default) or `postgres`. Postgres uses LISTEN/NOTIFY for everything that Redis pub/sub carried: live edits, realtime updates, notifications and cache coherence between processes. Sending works through any pooler, but each process holds one **listening connection that must be direct**: transaction poolers (PgBouncer in transaction mode, Neon's pooled host, Supabase port 6543) drop LISTEN. If `POSTGRES_URL` points at a pooler, set `POSTGRES_DIRECT_URL` to the direct address. Messages over ~4 KB wait in a `pubsub_messages` table (created automatically) and are cleaned after a minute. Every process is woken for every message, which is fine for a small deployment and wasteful for a large one. Set it the same on all services.
- **Awareness:** `AWARENESS_BACKEND=redis` (default) or `postgres`. Who is on a page (cursors) lives for 30 seconds. In Postgres it is one small write per cursor update, so it is the busiest of the Postgres backends; it was not measured.
- **Mail:** Amazon SES is the only provider, unless `SEND_EMAILS=false`: set `SES_REGION`, `SES_ACCESS_KEY_ID` and `SES_SECRET_ACCESS_KEY` (and optionally `SES_CONFIGURATION_SET`). The sender domain must be verified in SES (see `MAIL_FROM` in `packages/@deeplib/mail/src/index.ts`), and a new SES account is in the sandbox (it only sends to verified addresses) until AWS grants production access. The IAM user needs `ses:SendEmail` on the identity (and the configuration set). On Workers the three required values are repository secrets, and the configuration set is optional.

## 2. Database

Build the schema with the migrations, from a checkout of this repository (Node 22 and pnpm; run `pnpm install` and `pnpm run repo:build` first), with `POSTGRES_*` (or `POSTGRES_URL`) set as for the services and a direct connection (not a transaction pooler):

```console
pnpm db:migrate
```

Run it again after every update, before you deploy the new Workers: it applies only what is new. The baseline matches the production database (checked in full on 2026-12-04, indexes and constraints included). See [MIGRATIONS.md](./MIGRATIONS.md).

If your database was made earlier with `postgres-init.sql` (the former schema file), the command refuses to run and tells you why: compare it as MIGRATIONS.md describes, then `pnpm db:migrate --adopt 20231201000000_baseline.sql`. Never run the baseline on a database that has data.

## 3. Web client on Cloudflare

Build with your own URLs, then upload the output:

```console
HOST=example.com CLIENT_PORT=443 \
APP_SERVER_URL=https://api.example.com/trpc \
REALTIME_SERVER_URL=wss://realtime.example.com \
COLLAB_SERVER_URL=wss://collab.example.com \
pnpm --filter @deepnotes/client run build:static
cd apps/client && pnpm dlx wrangler deploy
```

`build:static` renders the public pages (home, pricing, help, articles...) to HTML files with the server-rendered build (`scripts/prerender.mjs`), so search engines and link previews see real content. `apps/client/wrangler.jsonc` serves `dist/static`: public pages straight from the files, unknown paths as a real 404, and the routes that need a session (`/account`, `/pages/*`, `/groups/*`, `/login`...) through the tiny worker in `src-worker/`, which returns an empty page that the browser fills in. The build fails if those two lists drift apart. `apps/client/public/_headers` sets the security headers. The variables are the public ones listed in `PUBLIC_ENV` in `apps/client/quasar.config.js`; `e2e/client-static.Dockerfile` is a working example. Also set `SEND_EMAILS` to match the Workers, and leave `DEV` unset.

Limits: the pages are rendered once at build time, logged out (a logged-in visitor sees the same HTML and the browser then takes over). Canonical links, `og:url` and the sitemap use `https://deepnotes.app`; change `SITE` in `apps/client/scripts/prerender.mjs` and `useMeta` for another domain.

## 4. Workers

`scripts/workers-deploy.sh` deploys the pieces (the CI `deploy` job runs it on every push to `main` whose commit passed). Settings come from repository secrets, listed in `scripts/workers-secret-names.mjs`; `node scripts/check-workflow-secrets.mjs` checks that `ci.yml` passes exactly those. Secrets are added by `wrangler deploy --secrets-file` but never removed by it: delete one with `wrangler secret delete`.

Things to know:

- Put Hyperdrive in front of Postgres for the app Worker. The realtime hub's LISTEN connection needs a direct address (`POSTGRES_DIRECT_URL`): poolers drop LISTEN.
- Durable Objects with open WebSockets are billed for their duration (no hibernation yet).
- Workers ignore `POSTGRES_CA_CERTIFICATE`; whether the host name is checked is unconfirmed.
- The scheduler Worker has a `GET /run` route that runs every job once. It exists only when `RUN_ENDPOINT=1` (the test stack sets it); a deployed Worker has no such route.
- Replacing `USER_EMAIL_ENCRYPTION_KEY`: set the new key as `USER_EMAIL_ENCRYPTION_KEY_FALLBACK` and deploy, then run `rotate-email-key` from the manager with the new key as current and the old one as fallback (a dry run first, then `apply`), and finally swap, deploy, and delete the fallback.

## 5. Cost floor

A free Postgres, the static client at no cost, and the Workers' own plan.

## 6. Check it works

`bash e2e/run.sh` builds the images and drives the app with a real browser (needs only Docker). It is the quickest way to confirm a change did not break hosting.
