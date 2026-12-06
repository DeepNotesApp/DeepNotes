# AGENTS.md

- Keep this file small: one short bullet per rule.
- For each subject: branch from `dev`, work there, merge into `dev`, delete the branch.
- Make a Conventional Commit per completed task; a branch may hold several tasks on one subject.
- Watch out for naivety: verify assumptions and consider what could break.
- Leave the codebase better than you found it: fix the issues you meet or cause (small ones now, in the same task) instead of leaving them behind.
- Schema changes are SQL files in `packages/@deeplib/data/migrations/` (README, "Contribute"): never edit a merged one; they must work with the code already live (expand, then contract).
- Before merging code changes, run `bash scripts/test-integration.sh`.
- After changing dependencies, verify from nothing: `pnpm run clean`, delete every `node_modules`, `pnpm install --frozen-lockfile`, then build, lint, type-check and `pnpm --filter @deepnotes/client run build:static`. Leftovers hide a missing package, and `tsc --build` skips what looks up to date.
- Browser E2E tests (`e2e/run.sh`) run in CI only, never locally (CI is free and spares local resources): to test a change, push its branch (not `dev` or `main`) and open a draft PR (CI runs only on pushes to `dev`/`main` and on PRs), then check the CI result there.
- CI cancels only an older run of the same branch or PR (concurrency group per ref): pushing another branch never disturbs a run in progress, so don't hold pushes back for it.
- Once the required local tests pass, merge into `dev` and delete the branch without asking: that is the standing workflow. Ask only about pushing `dev` or `main`, or what these rules do not cover.
- Pushing `main` deploys production: never push unless asked.
- Docker disk: a full C: once hung WSL. `e2e/run.sh` checks free space and prunes after itself; never bypass it, never loop rebuilds, and check `docker system df` after heavy Docker work.
- Client structure: by feature (`apps/client/src/features/<feature>/`, `core/`, `shared/`), see `docs/ground-truth/architecture.md`; put new code with the feature that owns it.
- Client logic: put rules in pure modules with a spec; take services from `app.env` (page code), `ClientServices` (data code) or arguments, never import the global state (`appRuntime`, `userSession`, `appStorages`: lint-enforced); import everything explicitly (no auto-imports, no auto-registered components); components get the page system from `usePages()` (see `docs/ground-truth/architecture.md`).
- Future goal: faster tests (browser test in CI under 4 minutes).
- Env files: `template.env` and the git-ignored `.env.prod` list the same variables, in the same order, with the same comments. After adding, removing or moving a variable, update all and run `node scripts/check-env-sync.mjs` (prints names only). Never print, commit or delete their values; put comments on their own line in `.env.prod`; wrap a value that contains `#` in double quotes (dotenv cuts it there; the check reports the names); leave `DEV` empty there (any value turns dev mode on).
- `docs/ground-truth/open-questions.md` is only for open questions, issues and problems; each one is a single line (a bullet that may be long), never wrapped or split over several lines. Add an issue there only if fixing it really needs extensive effort; otherwise fix it.
