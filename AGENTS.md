# AGENTS.md

- Keep this file small: one short bullet per rule.
- For each subject: branch from `dev`, work there, merge into `dev`, delete the branch.
- Make a Conventional Commit per completed task; a branch may hold several tasks on one subject.
- Watch out for naivety: verify assumptions and consider what could break.
- Before merging code changes, run `bash scripts/test-integration.sh` and, for runtime changes, `bash e2e/run.sh`.
- Once the required tests pass, merge into `dev` and delete the branch without asking: that is the standing workflow. Ask only about pushing `main` or what these rules do not cover.
- Pushing `main` deploys production: never push unless asked.
- Docker disk: a full C: once hung WSL. `e2e/run.sh` checks free space and prunes after itself; never bypass it, never loop rebuilds, and check `docker system df` after heavy Docker work.
- Future goal: faster tests (browser test in CI under 4 minutes).
- Env files: `template.env` and the git-ignored `.env.prod` list the same variables, in the same order, with the same comments. After adding, removing or moving a variable, update all and run `node scripts/check-env-sync.mjs` (prints names only). Never print, commit or delete their values; put comments on their own line in `.env.prod`; leave `DEV` empty there (any value turns dev mode on).
