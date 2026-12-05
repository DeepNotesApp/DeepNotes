# Delivery

How a change reaches users. The binding rules for agents are in `AGENTS.md`; this file is the reason behind them.

## Flow
1. Branch from `dev`, commit with Conventional Commits, merge into `dev`, delete the branch. `dev` is shared: merge into it locally, push it only when asked, never rewrite it.
2. CI (`.github/workflows/ci.yml`) on every push to `dev`/`main` and every PR (docs-only changes skip it): type check, lint, unit and integration tests (Postgres + KeyDB/Valkey in throwaway containers), then the browser test of the production stack (`e2e/run.sh`, Playwright against the real Workers in workerd).
3. **Pushing `main` deploys production**: the `deploy` job migrates the database, then deploys the client and the four Workers to Cloudflare. It runs when the commit passed CI (or already passed on `dev`). Never push `main` unless asked.

## Rules that carry weight
- **Migrations** are forward-only SQL; never edit a merged one; they must work with the code already live (expand, then contract), because `wrangler rollback` does not undo schema changes.
- **Browser E2E** runs only in CI, never locally (it uses much Docker disk).
- **Env files**: `template.env` and git-ignored `.env.prod` keep the same names in the same order (`node scripts/check-env-sync.mjs`); the deploy secrets list is `scripts/workers-secret-names.mjs`.
- Local: `pnpm run dev` (creates `.env`, starts Postgres, builds, runs Workers and client at `http://localhost:60379`); `pnpm test`; `bash scripts/test-integration.sh`.

## Gaps
- The deploy script itself is not covered by a test.
- Automated tests cover the crypto, data layer, Workers and key journeys; most client UI logic has none.

## Source
`.github/workflows/ci.yml`, `scripts/*`, `e2e/*`, `AGENTS.md`, `packages/@deeplib/data/src/migrate.ts`
