# Hosting DeepNotes

DeepNotes does not need a VPS, Dokploy or any particular host. It needs five things, and each can come from a different provider.

| Piece | What it is | Cheap options |
|---|---|---|
| Web client | Static files (`apps/client/dist/spa`) | Cloudflare Workers static assets, Pages, Netlify, any bucket + CDN |
| `app-server` | HTTP API (tRPC), port `APP_SERVER_PORT` | Any container host (Fly.io, Railway, Render, Cloud Run, a VM) |
| `realtime-server` | WebSocket, port `REALTIME_SERVER_PORT` | Same, with WebSocket support |
| `collab-server` | WebSocket, port `COLLAB_SERVER_PORT` | Same, with WebSocket support |
| `scheduler` | Clean-up jobs, no port | A container, or any cron running it with `--once` |
| Postgres 15+ | All persistent data | Neon, Supabase, Aiven, RDS, your own |
| Redis-compatible | Cache, pub/sub, collab edit buffer, rate limits | Upstash, Redis Cloud, Aiven Valkey, KeyDB, Valkey |

Status: the pieces below are tested locally with Docker (`bash e2e/run.sh`). They are **not** tested against any specific hosted provider, so check the notes on each one.

## 1. Settings

Copy `template.env` to `.env` (or set the same names in your host). Every service reads the same names.

- **Secrets:** `ACCESS_SECRET`, `REFRESH_SECRET`, `USER_EMAIL_SECRET` and every `*_ENCRYPTION_KEY` must be replaced with your own random values (the 32-byte keys are base64). Losing or changing an encryption key makes the data it protects unreadable, so back them up.
- **URLs:** `CLIENT_URL`, `APP_SERVER_URL`, `REALTIME_SERVER_URL` and `COLLAB_SERVER_URL` are the public URLs. The client has them built in (section 2), so a change needs a rebuild.
- **Postgres:** set `POSTGRES_URL` (the connection string your provider gives you), or the separate `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DATABASE`. `POSTGRES_SSL` is on unless set to `false`. Set `POSTGRES_POOL_MAX` low (for example 3) on plans with few connections: each service opens its own pool, and `pm2 -i max` multiplies that by the CPU count.
- **Redis:** set `REDIS_URL` (`rediss://` for TLS), or `KEYDB_HOSTS` and `KEYDB_PASSWORD`.
- **Locks:** `LOCK_BACKEND=redis` (default) or `postgres`. Postgres locks create a small `locks` table by themselves, so the database user needs `CREATE` rights.
- **Page updates:** `PAGE_UPDATES_BACKEND=redis` (default) buffers edits in Redis and saves them to Postgres every few seconds. `postgres` saves every edit at once and needs no Redis for them, at the cost of one database write per edit. Set it the same on `app-server` and `collab-server`, and don't switch a running system without draining first: edits still in the Redis buffer would not be read afterwards.
- **Data cache:** `DATA_CACHE_BACKEND=redis` (default) keeps a copy of frequently read data (roles, plans, sessions) in Redis. `none` skips it: every read that misses the in-process cache goes to Postgres, mostly primary-key lookups. Set it the same on all services. Hot fields still use the in-process cache, so it is a latency cost, not a correctness one; it was not measured under load.
- **Rate limits:** `RATE_LIMIT_BACKEND=redis` (default) or `postgres`. Postgres keeps login-attempt, demo, e-mail-code and look-up counters in a `rate_limits` table that creates itself. The general per-IP limit of the HTTP server (`@fastify/rate-limit`) then counts per process instead of being shared, so with `pm2 -i max` it is looser by the number of processes.
- **Messaging:** `PUBSUB_BACKEND=redis` (default) or `postgres`. Postgres uses LISTEN/NOTIFY for everything that Redis pub/sub carried: live edits, realtime updates, notifications and cache coherence between processes. Sending works through any pooler, but each process holds one **listening connection that must be direct**: transaction poolers (PgBouncer in transaction mode, Neon's pooled host, Supabase port 6543) drop LISTEN. If `POSTGRES_URL` points at a pooler, set `POSTGRES_DIRECT_URL` to the direct address. Messages over ~4 KB wait in a `pubsub_messages` table (created automatically) and are cleaned after a minute. Every process is woken for every message, which is fine for a small deployment and wasteful for a large one. Set it the same on all services.
- **Awareness:** `AWARENESS_BACKEND=redis` (default) or `postgres`. Who is on a page (cursors) lives for 30 seconds. In Postgres it is one small write per cursor update, so it is the busiest of the Postgres backends; it was not measured.
- **Mail:** at least one of Amazon SES, Brevo or Mailjet, unless `SEND_EMAILS=false`.

## 2. Database

Run `postgres-init.sql` once on an empty database (`psql "$POSTGRES_URL" -f postgres-init.sql`). It is a schema-only script and has no migration tool behind it yet.

Caveat: it was last checked against the code by comparing column names and by running the browser test on it. Indexes and constraints that exist only in the original production database are not covered. If you are migrating an existing production database, never run this script on it.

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

`build:static` renders the public pages (home, pricing, help, articles...) to HTML files with the server-rendered build (`scripts/prerender.mjs`), so search engines and link previews see real content. `apps/client/wrangler.jsonc` serves `dist/static`: public pages straight from the files, unknown paths as a real 404, and the routes that need a session (`/account`, `/pages/*`, `/groups/*`, `/login`...) through the tiny worker in `src-worker/`, which returns an empty page that the browser fills in. The build fails if those two lists drift apart. `apps/client/public/_headers` sets the security headers. Untested against a real Cloudflare account. The variables are the public ones listed in `PUBLIC_ENV` in `apps/client/quasar.config.js`; `e2e/client-static.Dockerfile` is a working example. Also set `SEND_EMAILS` to match the servers, and leave `DEV` unset.

Limits: the pages are rendered once at build time, logged out (a logged-in visitor sees the same HTML and the browser then takes over). Canonical links, `og:url` and the sitemap use `https://deepnotes.app`; change `SITE` in `apps/client/scripts/prerender.mjs` and `useMeta` for another domain.

## 4. Servers

Each service has a Dockerfile (`apps/<service>/Dockerfile`) that builds from the repository root:

```console
docker build -f apps/app-server/Dockerfile -t deepnotes-app-server .
```

The images start with `pm2 -i max`. On small hosts that means one process per CPU, each with its own database pool (see `POSTGRES_POOL_MAX`). Realtime and collab use WebSockets, so the host or load balancer must support them. Cross-instance messaging goes through Redis (tested with two instances per service).

The scheduler can run two ways:

- As a container, with `node index.js`: it repeats its jobs on its own timers.
- From any cron, with `node index.js --once`: it runs every job once and exits. Run it about every 5 minutes.

## 5. What is still not provider-free

- **Redis is optional.** Set `LOCK_BACKEND`, `PAGE_UPDATES_BACKEND`, `DATA_CACHE_BACKEND=none`, `PUBSUB_BACKEND`, `AWARENESS_BACKEND` and `RATE_LIMIT_BACKEND` to `postgres` (`none` for the cache) and no Redis is contacted: the browser test passes that way with no Redis container at all (`E2E_NO_REDIS=1 bash e2e/run.sh`). Cost: more load on Postgres (not measured under real traffic), the listening-connection rule above, and the HTTP server's general per-IP limit counting per process. Redis stays the better choice once traffic grows. Don't switch a running system without draining first (see Page updates).
- **Cloudflare Workers.** `apps/app-worker`, `apps/realtime-worker`, `apps/collab-worker` (Durable Objects), `apps/scheduler-worker` (cron triggers) and the static client replace the four Node services, with every backend set to `postgres` (see each `wrangler.jsonc`). Tested in workerd with Docker (`E2E_APP=worker`, `E2E_COLLAB=worker`, `E2E_REALTIME=worker`) and on a real account (`scripts/workers-deploy.sh`). Put Hyperdrive in front of Postgres for the app Worker; the hubs' LISTEN connection needs `POSTGRES_DIRECT_URL`. Durable Objects with open WebSockets are billed for their duration (no hibernation yet).
- **Cost floor** with the cheapest hosted pieces: a free Postgres, optionally a free-tier Redis, the static client at no cost and three small always-on containers (or the Workers above).

## 6. Check it works

`bash e2e/run.sh` builds all images and drives the app with a real browser (needs only Docker). It is the quickest way to confirm a change did not break hosting. It also runs with only URLs set: `REDIS_URL=… POSTGRES_URL=… bash e2e/run.sh`.
