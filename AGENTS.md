# AGENTS.md

## Keep this file small
- Short bullet points only. No prose, history or tutorials.
- Add a rule only if an agent would likely get it wrong without it.
- Edit or delete stale bullets instead of appending. Aim for under 50 lines.

## Workflow (every task)
- Branch from `dev`: `git switch -c <type>/<short-name> dev`.
- Do the work and verify it on that branch.
- Merge: `git switch dev && git merge --no-ff <branch>`.
- Delete it: `git branch -d <branch>`.
- One task per branch. Conventional Commits.
- Don't push unless asked: pushing `dev` may deploy to production.

## Watch out for naivety
- Verify claims by running them. Don't trust docs, plans, comments or memory.
- Ask "what breaks in production?": existing data, old installed clients, config, rollback.
- A passing build isn't proof. Run the changed behaviour.
- Say what you didn't verify.
- Correct the plan when evidence disagrees with it.

## Don't break
- Existing encrypted data must stay decryptable: KDF, associated data, `WrappedData`, msgpack.
- Old installed clients still speak today's tRPC, realtime, collab and WebSocket protocols.
- Never commit or print `.env*` secrets. The repo is public.
- Never commit `docs/artifacts/` (local plans, some private).
- Ask before touching production, DNS, cloud resources or user data.
