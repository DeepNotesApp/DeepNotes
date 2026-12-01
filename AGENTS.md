# AGENTS.md

- Keep this file small: one short bullet per rule.
- For each subject: branch from `dev`, work there, merge into `dev`, delete the branch.
- Make a Conventional Commit per completed task; a branch may hold several tasks on one subject.
- Watch out for naivety: verify assumptions and consider what could break.
- Before merging code changes, run `bash scripts/test-integration.sh` and, for runtime changes, `bash e2e/run.sh`.
- Pushing `main` deploys production: never push unless asked.
- Future goal: faster tests (browser test in CI under 4 minutes).
