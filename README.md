# DeepNotes

An open-source, end-to-end encrypted infinite canvas for notes, with deep nesting and realtime collaboration.

**[deepnotes.app](https://deepnotes.app)** · [Whitepaper](https://deepnotes.app/whitepaper) · [Discord](https://discord.gg/UaF2gPTUPh) · [Reddit](https://www.reddit.com/r/DeepNotesApp/)

[![CI](https://github.com/DeepNotesApp/DeepNotes/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DeepNotesApp/DeepNotes/actions/workflows/ci.yml)

<a href="https://deepnotes.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/client/public/screenshots/canvas-dark.webp">
    <img src="apps/client/public/screenshots/canvas-light.webp" alt="A product roadmap as a mind map of formatted, connected notes">
  </picture>
</a>

## What it is

- **Infinite canvases:** place notes anywhere; notes hold other notes (containers) to any depth; connect them with arrows.
- **Linked pages, no folder tree:** your structure builds itself as you link and navigate.
- **End-to-end encryption:** content is encrypted in your browser before it is sent. Free plan included.
- **Realtime collaboration:** shared groups with roles, public read-only groups, group passwords and page history (Pro).
- **Web only:** an installable PWA for computers, phones and tablets. Licensed AGPL-3.0.

What the app is, what it can and cannot do, and what we may claim about it are written down in [docs/ground-truth](docs/ground-truth/README.md). That is the source of truth: when this README or the website disagrees with it, one of them is wrong.

## Develop

You need Node.js 22 (newer versions don't work yet), pnpm 9 and Docker.

```console
git clone https://github.com/DeepNotesApp/DeepNotes && cd DeepNotes && corepack enable && pnpm install && pnpm run dev
```

(On Windows, use WSL or Git Bash.) `pnpm run dev` is safe to run again. It:

- creates `.env` from `template.env`, and each Worker's `.dev.vars` from `.env` (a `.dev.vars` you edited by hand is left alone);
- starts Postgres with Docker and waits for it (`--no-db` skips this, to use your own database set in `.env`);
- builds the workspace packages and applies the database migrations;
- runs the four Workers (`wrangler dev`, ports 3000, 3001, 3002 and 3004) and the frontend (`vite`).

Open `http://localhost:60379` (the `CLIENT_URL` in `.env`). Other URLs won't work: the Workers only allow that origin. Ctrl+C stops everything. To run only a part: `pnpm run workers:dev` or `pnpm run spa:dev`.

Layout: `apps/client` (Vue 3 + Vite), `apps/{app,realtime,collab,scheduler}-worker` (Cloudflare Workers), `apps/app-server` (the API code the Worker and client import), `apps/manager` (maintainer CLI), `packages/@deeplib/*` (domain), `packages/@stdlib/*` (generic). See [architecture](docs/ground-truth/architecture.md).

## Test

- `pnpm test`: unit tests (after `pnpm run repo:build`).
- `pnpm check`: build, lint, type-check and unit tests, about 17 s (everything the fast loop needs). `pnpm check:full` adds the client's type-aware lint, which takes about a minute and which CI runs.
- `pnpm cli`: makes a test account without a mailbox, in the database of `.env` or `.env.prod`, and manages those ([delivery](docs/ground-truth/delivery.md)).
- `bash scripts/test-integration.sh`: also the tests that need Postgres, in a throwaway container.
- `bash e2e/run.sh`: the production stack (static client plus the four Workers in workerd, Postgres only) driven by a real browser. Needs Node, pnpm and Docker, and runs in CI (locally only with `E2E_LOCAL=1`: it rewrites the Workers' `.dev.vars`). CI runs it on every push.

## Self-hosting

DeepNotes runs on **Cloudflare Workers and one Postgres database**. That is what production runs and what `e2e/run.sh` tests. It has been tested on a real Cloudflare account and in workerd with Docker; it has **not** been tested on any other host.

| Piece | What it is |
|---|---|
| Web client | Static files (`apps/client/dist/static`), served by Workers static assets |
| `apps/app-worker` | HTTP API (tRPC), the multi-step WebSockets, the Stripe webhook. Use Hyperdrive in front of Postgres |
| `apps/realtime-worker` | Realtime hub (Durable Objects, one per shard). Its LISTEN connection needs `POSTGRES_DIRECT_URL` |
| `apps/collab-worker` | Collaboration (one Durable Object per page) |
| `apps/scheduler-worker` | Clean-up jobs, the daily feedback digest and the alert when sign-ups stop (cron triggers) |
| Postgres 15+ | All persistent data: Neon, Supabase, Aiven, Render, RDS, your own |

Postgres is the only datastore: locks, rate limits, messaging between services and page updates all live in it (the app Worker's flood limit is Cloudflare's rate limiter).

If you modify DeepNotes and run it as a service, the AGPL-3.0 requires you to offer your users the source.

### 1. Settings

Copy `template.env` to `.env` (or set the same names in your host). Every service reads the same names.

- **Secrets:** replace `ACCESS_SECRET`, `REFRESH_SECRET`, `USER_EMAIL_SECRET` and every `*_ENCRYPTION_KEY` with your own random values (the 32-byte keys are base64). **Losing or changing an encryption key makes the data it protects unreadable: back them up.**
- **URLs:** `CLIENT_URL`, `APP_SERVER_URL`, `REALTIME_SERVER_URL` and `COLLAB_SERVER_URL` are the public URLs. The client has them built in (section 3), so a change needs a rebuild.
- **Postgres:** `POSTGRES_URL`, or `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DATABASE`. `POSTGRES_SSL` is on unless set to `false`. Set `POSTGRES_POOL_MAX` low (for example 3) on plans with few connections: each Worker isolate opens its own pool.
- **Direct connection:** each realtime process holds one LISTEN connection that must be direct. Transaction poolers (PgBouncer in transaction mode, Neon's pooled host, Supabase port 6543) drop LISTEN. If `POSTGRES_URL` points at a pooler, set `POSTGRES_DIRECT_URL` to the direct address.
- **Messaging** runs over LISTEN/NOTIFY: every listening process is woken for every message, which is fine for a small deployment and wasteful for a large one. Messages over about 4 KB wait in `pubsub_messages`; the scheduler removes them, and expired locks and rate limits.
- **Mail:** Amazon SES is the only provider, unless `SEND_EMAILS=false`. Set `SES_REGION`, `SES_ACCESS_KEY_ID`, `SES_SECRET_ACCESS_KEY` (and optionally `SES_CONFIGURATION_SET`). The sender domain must be verified in SES (`MAIL_FROM` in `packages/@deeplib/mail/src/from.ts`); a new SES account is in the sandbox (verified addresses only) until AWS grants production access. The IAM user needs `ses:SendEmail` on the identity and configuration set. The daily feedback digest, and a warning when a site that usually gets sign-ups has had none for 4 days, go to `FEEDBACK_DIGEST_TO` (default: the sender address); in the sandbox that address must be verified in SES.
- **Bot check:** optional Cloudflare Turnstile on registration and on the feedback form for visitors who are not signed in. Create a widget in the Cloudflare dashboard (Turnstile), then set `TURNSTILE_SITE_KEY` (public, built into the client) and `TURNSTILE_SECRET_KEY`. Without them both work unchecked.
- **Billing:** Stripe, with `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MONTHLY_PRICE_ID`, `STRIPE_YEARLY_PRICE_ID`. The webhook endpoint is `/stripe/webhook` on the app Worker, for `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`.
- Leave `DEV` empty in production: any value, even `false`, turns development mode on.

### 2. Database

From a checkout (Node 22, `pnpm install`, `pnpm run repo:build`), with `POSTGRES_*` or `POSTGRES_URL` set as for the services, and a direct connection (with neither `POSTGRES_URL` nor `POSTGRES_HOST` set, the checkout's `.env` is read):

```console
pnpm db:migrate                  # run what is pending
pnpm db:migrate --status         # list applied and pending; changes nothing
```

Run it after every update, before deploying the new Workers: it applies only what is new, all in one transaction (a failure leaves the database as it was), each migration waiting at most 15 s for a lock.

**Adopting a database that already has the schema** (made earlier from the former `postgres-init.sql`): the runner refuses to run on it. Compare its schema with the baseline, then record the baseline without running it. Never run the baseline on a database that has data.

```console
psql "$URL" -At -F ' | ' -f scripts/db-schema-inventory.sql > theirs.txt
# the same on a database that `pnpm db:migrate` just built, then:
diff theirs.txt fresh.txt      # only knex_migrations*, locks, rate_limits, pubsub_messages may differ
pnpm db:migrate --adopt 20231201000000_baseline.sql
pnpm db:migrate                # then whatever came after it
```

A local development database that holds no data you need can be recreated (`docker compose down -v`, delete `postgres_data`); look at what it holds first, as it may be a copy of production data.

### 3. Web client

Build with your own URLs, then upload the output:

```console
HOST=example.com CLIENT_PORT=443 \
APP_SERVER_URL=https://api.example.com/trpc \
REALTIME_SERVER_URL=wss://realtime.example.com \
COLLAB_SERVER_URL=wss://collab.example.com \
pnpm --filter @deepnotes/client run build:static
cd apps/client && pnpm dlx wrangler deploy
```

`build:static` renders the public pages (home, pricing, whitepaper, articles) to HTML by running the app in Node (`scripts/prerender.mjs`), so search engines and link previews see real content. `apps/client/wrangler.jsonc` serves `dist/static`: public pages from the files, unknown paths as a real 404, and routes that need a session (`/account`, `/pages/*`, `/groups/*`, `/login`...) through the tiny worker in `src-worker/`, which returns an empty page the browser fills in. The build fails if those two lists drift apart. `apps/client/public/_headers` sets security headers. The build reads the public variables listed in `PUBLIC_ENV` in `apps/client/scripts/env.mjs`; the `build:static` step of `e2e/run.sh` is a working example. Set `SEND_EMAILS` to match the Workers.

Limits: pages are rendered once at build time, logged out. Canonical links, `og:url` and the sitemap use `https://deepnotes.app`: change `SITE` in `apps/client/scripts/prerender.mjs` and `useMeta` for another domain.

### 4. Workers

`scripts/workers-deploy.sh` deploys the pieces. Settings come from repository secrets listed in `scripts/workers-secret-names.mjs` (`node scripts/check-workflow-secrets.mjs` checks that `ci.yml` passes exactly those). Secrets are added by `wrangler deploy --secrets-file` but never removed by it: delete one with `wrangler secret delete`.

- Put Hyperdrive in front of Postgres for the app Worker; the realtime hub's LISTEN connection needs `POSTGRES_DIRECT_URL`.
- Durable Objects with open WebSockets are billed for their duration (no hibernation yet).
- Workers ignore `POSTGRES_CA_CERTIFICATE`; whether the host name is checked is unconfirmed.
- The scheduler Worker has `GET /run`, which runs every job once, only when `RUN_ENDPOINT=1` (the test stack sets it).
- Replacing `USER_EMAIL_ENCRYPTION_KEY`: set the new key as `USER_EMAIL_ENCRYPTION_KEY_FALLBACK` and deploy; run `rotate-email-key` from the manager with the new key as current and the old as fallback (a dry run first, then `apply`); swap, deploy, and delete the fallback.
- Page keyrings stored readable by the server (first pages of accounts made before 2026-12-06): `seal-page-keyrings` in the manager counts them and changes nothing. It names the database it looks at: `.env` wins over `.env.prod`, so for production start the manager with `cd apps/manager && pnpm exec tsx --env-file=../../.env.prod src/index.ts`. Apply it only once the client that opens sealed pages has been live long enough for open tabs to have reloaded: an older one says the page cannot be read. Start with one page of an account you can sign in to (`seal-page-keyrings apply <page id>`), open it, then a few (`apply 20`), then `apply all`. Run it again if any changed meanwhile. Database backups from before still hold the readable keyrings until they expire.

Cost floor: a free Postgres, the static client at no cost, and the Workers' own plan. To check a setup works, run `bash e2e/run.sh`.

**Monitoring** is set up outside the Workers. An uptime monitor watches the client, `/health` on the app Worker (it answers 503 when the database is unreachable) and `/health` on the realtime and collab Workers (only proves they run). The scheduler reports each cron run to a heartbeat monitor (`HEALTHCHECK_HOURLY_URL`, `HEALTHCHECK_DAILY_URL`). Errors reach Cloudflare's Workers Issues, turned on in each `wrangler.jsonc`.

## Contribute

- Schema changes are SQL files in `packages/@deeplib/data/migrations/`, named `<UTC timestamp>_<what>.sql` (`date -u +%Y%m%d%H%M%S`), plain SQL, schema-qualified (`public.x`). **Never edit a merged migration**: the runner doesn't look at contents once recorded, so an edit changes only fresh databases. Fix forward with a new one. Migrations are forward only; add `-- migrate:no-transaction` for `CREATE INDEX CONCURRENTLY` (one statement, re-runnable).
- **Expand, then contract.** Rolling back Workers (`wrangler rollback`) does not undo a migration, so the running code must always work with the schema that is there: add a table or a nullable/defaulted column in one release; remove or rename in two or three (stop using it, release, then drop). Don't add `NOT NULL` without a default to a table with rows, change a column type in place, or take long locks on `page_updates` and `page_snapshots`. Use nothing newer than Postgres 15.
- A push to `main` runs the CI `deploy` job: migrate, then deploy the Workers. If the migration fails, the Workers are not deployed.
- `template.env` and the git-ignored `.env.prod` list the same variables in the same order; after changing one run `node scripts/check-env-sync.mjs`.
- Commit with Conventional Commits.
- Found a security problem? Email it privately: see [SECURITY.md](SECURITY.md).

## Thanks

[Vue.js](https://vuejs.org/), [Vite](https://vite.dev/), [Reka UI](https://reka-ui.com/), [Yjs](https://docs.yjs.dev/), [Tiptap](https://tiptap.dev/), [libsodium](https://libsodium.gitbook.io/), [Cloudflare Workers](https://workers.cloudflare.com/), [PostgreSQL](https://www.postgresql.org/), and many more.
