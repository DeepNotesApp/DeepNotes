# Ground truth

What DeepNotes is, as the code makes it. Marketing, advertising, the README and our own decisions are derived from these files, never the other way round. If a public page disagrees with a file here, the page is wrong or the file is: settle it against the code, then fix one of them.

| File | The idea |
|---|---|
| [purpose.md](purpose.md) | Why DeepNotes exists, who it is for, what it refuses to be |
| [canvas.md](canvas.md) | Notes, containers and arrows on an infinite canvas |
| [pages.md](pages.md) | Pages, navigation, deletion, history |
| [encryption.md](encryption.md) | What is end-to-end encrypted, and what is not |
| [groups.md](groups.md) | Sharing and realtime collaboration |
| [plans.md](plans.md) | Basic and Pro, limits, billing (the only place numbers live) |
| [accounts.md](accounts.md) | Sign-up, sign-in, sessions, two-factor, deletion |
| [limits.md](limits.md) | What it deliberately or currently cannot do |
| [architecture.md](architecture.md) | How it runs |
| [client-styling.md](client-styling.md) | Tailwind first, the element styles below it, and our components |
| [delivery.md](delivery.md) | How a change reaches production |
| [claims.md](claims.md) | What we may say publicly, and known wrong public text |

## Rules for keeping these true

- One fact lives in one file. Others link to it. Numbers (prices, limits, durations) live in `plans.md`, `pages.md` and `accounts.md` only.
- Say what the code does, not what it was meant to do. A gap between the two goes under **Gaps** in the file concerned, with the file that shows it, until it is fixed.
- Every file ends with **Source**: the paths to re-check. Change behavior, change the file in the same commit.
- Keep each file short. If it grows past about 90 lines, the idea is really two ideas.
- Doubts and unanswered questions never go in these files or in git: keep them in the local, git-ignored `open-questions.md` (listed in `.git/info/exclude`, like `docs/artifacts`). Be blunt there. Move an answer here only once the code or the maintainer has settled it.
- Unverifiable from code (legal text, Stripe dashboard values, hosting regions) is marked **Unverified**.

Last checked against `dev` at `f7744dec`, 2026-12-13 (paths, behavior changed since the previous check, and the statements above each **Source**; legal text and dashboard values stay **Unverified**).
