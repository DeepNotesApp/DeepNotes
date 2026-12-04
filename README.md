# DeepNotes

Website: [https://deepnotes.app](https://deepnotes.app)

DeepNotes is an open source, end-to-end encrypted infinite canvas tool with deep page nesting and realtime collaboration.

## Why DeepNotes?

- **Infinite canvases:** Free yourself from the big wall of text.
- **Deep page nesting:** Explore concepts in all their complexity.
- **End-to-end encryption:** Keep your notes well protected.
- **Realtime collaboration:** Create groups to collaborate with your team.
- **Flexible note system:** Organize your notes in whatever way you want.
- **Lifelong storage:** Never lose your notes ever again.

## Development

You need Node.js 22 (newer versions don't work yet), pnpm 9 and Docker.

```console
git clone https://github.com/DeepNotesApp/DeepNotes && cd DeepNotes && corepack enable && pnpm install && pnpm run dev
```

(On Windows, use WSL or Git Bash to run the commands above)

`pnpm run dev` does the rest, and is safe to run again:

- creates `.env` from `template.env` and each Worker's `.dev.vars` from `.env` (a `.dev.vars` you edited by hand is left alone);
- starts Postgres with Docker and waits for it (`--no-db` skips this, to use your own database set in `.env`);
- builds the workspace packages;
- runs the four Workers (`wrangler dev`, ports 3000, 3001, 3002 and 3004) and the frontend (`quasar dev -m spa`).

Open `http://localhost:60379` (the `CLIENT_URL` in `.env`). Other URLs won't work: the Workers only allow that origin. Ctrl+C stops everything.

To run only a part, use `pnpm run workers:dev` or `pnpm run spa:dev`.

## Hosting

See [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md) for running DeepNotes on any provider.

## Tests

- `pnpm test` runs the unit tests (after `pnpm run repo:build`).
- `bash scripts/test-integration.sh` also runs those that need Postgres and KeyDB, in throwaway containers (the KeyDB code paths are still in the data layer, but production uses Postgres only). Add `REDIS_SERVER=valkey` to use Valkey instead of KeyDB.
- `bash e2e/run.sh` runs what production runs (the static client and the app, realtime, collab and scheduler Workers in workerd, on Postgres alone) and drives it with a real browser. It needs only Docker.

## Special thanks to these libraries for making DeepNotes possible:

- [Vue.js](https://vuejs.org/): Reactivity, component system, and more
- [Quasar Framework](https://quasar.dev/): Cross-platform frontend framework
- [Yjs](https://docs.yjs.dev/): Realtime collaboration
- [Tiptap](https://tiptap.dev/): Rich text editor
- [KeyDB](https://docs.keydb.dev/) and [Redis](https://redis.io/): Scalable shared memory and communication
- And many more...
