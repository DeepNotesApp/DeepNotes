# Delivery

How a change reaches users. The binding rules for agents are in `AGENTS.md`; this file is the reason behind them.

## Flow
1. Branch from `dev`, commit with Conventional Commits, merge into `dev`, delete the branch.
2. CI (`.github/workflows/ci.yml`) on every push to `dev`/`main` and every PR (docs-only changes skip it): type check, lint, unit and integration tests (Postgres in a throwaway container), then the browser test of the production stack (`e2e/run.sh`, Playwright against the real Workers in workerd).
3. **Pushing `main` deploys production**: the `deploy` job migrates the database, then deploys the client and the four Workers to Cloudflare. It runs when the commit passed CI (or already passed on `dev`). Never push `main` unless asked.

## Rules that carry weight
- **Migrations** are forward-only SQL; never edit a merged one; they must work with the code already live (expand, then contract), because `wrangler rollback` does not undo schema changes.
- **Browser E2E** runs only in CI, never locally (it uses much Docker disk). Docker is not part of production; it supplies a throwaway Postgres (locks, LISTEN/NOTIFY and migrations need a real server) and the isolated, offline stack. `e2e/run.sh` builds the Workers and the client on the machine (pnpm, from the lockfile; in CI after the shared `.github/actions/setup`) and `e2e/compose.yml` mounts the checkout into plain Node containers, one per Worker, setting each one's port and visible settings: no image is built from the code, which is what made the job slow (six images, each installing from nothing).
- **Env files**: `template.env` and git-ignored `.env.prod` keep the same names in the same order (`node scripts/check-env-sync.mjs`); the deploy secrets list is `scripts/workers-secret-names.mjs`.
- Local: `pnpm run dev` (creates `.env`, starts Postgres, builds, runs Workers and client at `http://localhost:60379`); `pnpm test`; `bash scripts/test-integration.sh`.

## Alerts
Heartbeat monitors watch the scheduler's runs. Broken registration shows as nothing at all, so the daily job mails the maintainer when a site that had at least 20 sign-ups in the month before has had none for 4 days, then weekly (`packages/@deeplib/data/src/signup-silence.ts`).

A daily canary (`.github/workflows/canary.yml`, `e2e/browser/canary.js`) signs in to the live site in a real browser with a dedicated account flagged `is_canary` (made by the account CLI, below; left out of the usage report, the sign-up alarm and the manager's mass mail), writes a note, reads it back from a second fresh browser and deletes it, then pings the Healthchecks check `deepnotes-canary` (`/fail` with the log tail on a failure). It never signs up (a live sign-up needs a mailbox for the verification link) and only deletes notes whose text starts with `canary-`. It refuses to run against a host other than `deepnotes.app` or localhost, and a misconfiguration (exit 2) sends no ping, so the silence alarms too. Secrets: `CANARY_EMAIL`, `CANARY_PASSWORD`, `HEALTHCHECK_CANARY_URL`. The browser test runs the same script against its own stack. Like every browser test it fails on anything the Content-Security-Policy blocks, except the script Cloudflare's JavaScript Detections adds to live pages while it is on.

## Test accounts
`pnpm cli` (`apps/manager/account`) creates and manages test accounts straight in a database, as a menu or one command at a time (`--help`). A registration needs no mailbox this way: the CLI runs the client's own key generation (with the page's Argon2 script) and the server's own `registerUser`, marks the address verified and flags the account `is_canary`, in one transaction. It takes only addresses no mail can reach (`*.invalid`, `*.test`, `*.example`, `example.com/net/org`) and acts on no account that lacks the flag or such an address. It needs what the server needs to store an account (the database and the server's keys, from `.env` or `.env.prod`), and refuses to run when the database is not the one the chosen environment names, lacks a migration or has one more, or holds accounts those keys cannot read. It does not check that the checkout is the deployed commit: run it from that one for production.

## Limits
The app Worker is behind Cloudflare's rate limiter (`wrangler.jsonc`, per IP and location). Each realtime and collab connection has its own budget (commands, subscriptions, messages, bytes; `TokenBucket`) and is closed past it. Every byte input of the API has a size limit (`apps/app-server/src/utils/zod-bytes.ts`: 256 KiB for keys, names and titles, 32 MiB for page content), and a value written through realtime is limited to 256 KiB.

## Bots
Cloudflare's Bot Fight Mode is off for the zone: it challenged the canary, which runs from GitHub, and on the free plan no rule can exempt anyone from it. What stands against bots is the Turnstile check on registration and visitors' feedback, the rate limits below and the limits on wrong passwords (`accounts.md`). The Turnstile secret is set directly on the app Worker, not in GitHub's secrets or `.env.prod`: a deploy keeps it, and a new Worker needs it set again (the widget, in the Cloudflare dashboard, shows it).

## Content-Security-Policy
The static client sends an enforced `Content-Security-Policy` header per page (`apps/client/scripts/csp.mjs`, written into `_headers` by `prerender.mjs`): scripts must be the site's own files, a third party it names (Stripe, Turnstile, Cloudflare Web Analytics), or an inline script whose hash is listed for that page. Images, media and `connect-src` take any `https:` address, because notes embed images from anywhere. `https:` does not cover WebSockets, so `connect-src` also names each server's `wss:` origin (the app server's included: multi-step operations are WebSockets). Browsers report what is blocked to `POST /csp-report` on the app Worker, which logs 1 in 5 (Cloudflare Workers Logs, search "CSP report"; the report's `script-sample` shows how a blocked script begins). Expected there: browser extensions, and the inline script Cloudflare's JavaScript Detections adds to each response (`window.__CF$cv$params`), which cannot be hashed and is blocked. Those reports come only while JavaScript Detections is on for the zone. `REPORT_ONLY = true` tries a stricter rule without blocking. The browser tests serve the built `_headers` and fail on anything the policy blocks. The client also reports where it failed to `POST /client-error` (error type and positions in the built files, nothing else; search "Client error"). The build writes unlinked source maps (`*.js.map`) to read those positions.

## Search and link previews
Static headers (`public/_headers`): frame denial, no referrer, `nosniff`, a restrictive `Permissions-Policy`; the shell Worker (`src-worker/index.js`) adds `X-Robots-Tag: noindex` to every session-only route except login and register (robots.txt cannot do it: a blocked URL never shows its noindex). HSTS is a zone setting at Cloudflare, **Unverified** from code. `test/static-headers.spec.ts` covers both.

Every public page is prerendered (`apps/client/scripts/prerender.mjs`) and the build refuses a page whose head fails `scripts/seo-checks.mjs`: title and description of a useful length, one canonical link equal to the page's address, Open Graph tags named by `property` (Twitter's by `name`), an absolute share image, valid JSON-LD. The tags come from `src/shared/utils/social-meta.ts` (through `useMeta`); the schema.org data from `features/marketing/structured-data.ts`, which reads the prices from `plans.ts` (it states what is charged: Pro yearly is $48, not "$4"). The home page is a `SoftwareApplication`, the article an `Article`. Left alone on purpose: the home hero image stays `loading="lazy"` (both theme images are in the HTML, so `eager` would fetch the hidden one too; `index.html` preloads the right one), and the sitemap has no `lastmod` (the Docker build has no git history, and a build date would be false).

## Gaps
- The deploy script itself is not covered by a test.
- Automated tests cover the crypto, data layer, Workers and key journeys; most client UI logic has none.

## Source
`.github/workflows/ci.yml`, `scripts/*`, `e2e/*`, `AGENTS.md`, `packages/@deeplib/data/src/migrate.ts`
