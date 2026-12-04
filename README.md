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
git clone https://github.com/DeepNotesApp/DeepNotes && cd DeepNotes && cp template.env .env && corepack enable && pnpm install && pnpm run repo:build && docker compose up -d
```

(On Windows, use WSL or Git Bash to run the commands above)

1. Run `pnpm run dev` to start the four Workers (`wrangler dev`, ports 3000, 3001, 3002 and 3004). Each reads its settings from a `.dev.vars` file in its folder; `apps/*-worker/Dockerfile` shows which variables each one needs.
2. Run one of these commands to start the frontend server:
   - `pnpm run spa:dev` to start the Single Page Application app.
   - `pnpm run ssr:dev` to start the Server Side Rendered app.

(You must access the app through `http://localhost:60379` by default. Other URLs won't work. You can configure the host and ports in the `.env` file.)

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
