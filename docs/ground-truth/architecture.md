# Architecture

TypeScript monorepo (pnpm, Turbo). Node 22 (newer breaks the locked `msgpackr`). Production = Cloudflare + one Postgres. There is no Redis and no Node server in production.

```
browser (Vue 3 + Quasar, static files)
  ├─ HTTPS /trpc ─────────► app-worker       tRPC API, multi-step WebSockets, Stripe webhook
  ├─ WSS ─────────────────► realtime-worker  Durable Object hub(s): live values, notifications
  ├─ WSS /page:<id> ──────► collab-worker    one Durable Object per page: Yjs updates, presence
  └─ cron ────────────────► scheduler-worker hourly demo purge, daily deleted-object purge
                 all ─► Postgres 15+ (Hyperdrive for pooling; realtime needs a direct connection)
```

## Pieces
| Path | Role |
|---|---|
| `apps/client` | Quasar/Vite client; public pages prerendered to static HTML; tRPC client typed from `@deepnotes/app-server` |
| `apps/app-server` | Library of tRPC routers and WebSocket procedures, imported by `app-worker` and the client (types) |
| `apps/{app,realtime,collab,scheduler}-worker` | The deployed Workers (`wrangler.jsonc` each) |
| `apps/manager` | Maintainer CLI: user deletion, email-key rotation, Stripe reconcile, notices |
| `packages/@deeplib/*` | Domain: data hashes, models, mail (SES), roles/constants (`misc`), Worker glue |
| `packages/@stdlib/*` | Generic: crypto, data abstraction, locks, base64, color, Vue helpers |

## Ideas that explain the code
- **Data abstraction**: reads and writes go through named "hashes" (`user`, `group`, `page`, `group-member`…) with per-field read permissions (`userGettable`). Clients subscribe to fields through the realtime hub; the server decides which fields a user may read.
- **Backends are switchable** (`*_BACKEND` settings): production sets every one to `postgres` (locks, page updates, pub/sub via LISTEN/NOTIFY, awareness, rate limits) or `none` (cache). The Redis paths stay in code on purpose, as an optional backend (Valkey or Upstash later, to take read load off Postgres), and `scripts/test-integration.sh` keeps them tested; they have not been run on Workers. Workers KV is eventually consistent, so it fits only the data cache, never locks, rate limits, messaging or page updates.
- **Locks** serialize multi-step operations per user, group and page.
- **Multi-step WebSockets** (password/email change, key rotation, invitations, moving pages) let the browser decrypt, re-encrypt and send back while the server holds locks.
- **Page storage**: each edit is one encrypted row in `page_updates`; snapshots compact history ([pages.md](pages.md)).
- Stripe is the single source of plan state ([plans.md](plans.md)).

## Data
Schema: SQL files in `packages/@deeplib/data/migrations/` (`pnpm db:migrate`). Tables created by code at runtime: `locks`, `rate_limits`, `pubsub_messages`. Almost every sensitive column is `bytea` ciphertext ([encryption.md](encryption.md)).

## Secrets that matter
Session secrets (`ACCESS_SECRET`, `REFRESH_SECRET`), email pepper (`USER_EMAIL_ENCRYPTION_KEY`, `USER_EMAIL_SECRET`), and the other `*_ENCRYPTION_KEY`s. Losing the encryption keys makes the data they protect unreadable; rotating the email key has a documented fallback procedure. Never commit values; `template.env` lists names.

## Client page and note code
- The rules of a note or arrow are plain functions of plain data in their own files (`notes/note-layout.ts`, `notes/alignment.ts`, `notes/resize-math.ts`, `notes/dragging-math.ts`, `arrows/arrow-geometry.ts`, `elems/find-navigation.ts`, `utils/link-url.ts`); `PageNote` and `PageArrow` only read their state and call them. New rules go there, with a spec in `apps/client/test/`.
- Page code takes what it needs from its `Pages` (`app.react.page`, `app.env`, see `pages/pages-env.ts`), never from global state; `app-runtime.ts` is the one place that binds `app.env` to the real app (route, auth, realtime context, the page websocket, the tiptap schema). The page editor's model (`features/canvas/*.ts` and its `notes`, `arrows`, `regions`, `selection`, `camera`, `space`, `elems` and `collab` folders) imports no store, router helper, tRPC client or computed graph: ESLint enforces it, and each class receives only its slice of `env` (`dom`, `tiptap`, `userId`...) as its own argument, never by going through the page. The websocket is the one adapter allowed to, because `env` creates it. A spec passes a fake: `test/support/real-page.ts` builds a real `Page` (every part, a real Yjs document, no DOM, no network) for behaviour that spans parts (selection, deleting, cloning, undo); `test/support/fake-page.ts` is the smaller fake for `Serialization`.
- `Page` builds its parts with `new` (there is no factory table). Each part declares in `type PageDeps = Pick<Page, ...>` the parts of the page it uses; the compiler enforces it, and `test/page-architecture.spec.ts` fails if the parts depend on each other in a circle or declare what they do not use. Reactions across parts are wired in `Page` (for example a note put back in a region leaves the selection), not called from one part into another. Notes and arrows (and the sync classes) take the whole `Page`, because they are the page's contents. The page is not a region: `page.root` (`PageRoot`) is the region at the top, with the page's own notes and arrows, and a note that holds others is the other kind of region (`PageRegion = PageRoot | PageNote`).
- State has one owner. Whether an element is selected, active, editing, dragged or resized is derived from the selection, the active element, editing, dragging and resizing; the element never holds a copy. The arrows of a note come from the arrow registry's index (`arrows.react.byNote`), never from mounted views. `selection.activate(elem)` makes an element active and selects it first; `activeElem.set` only records which one. Text formatting (`editing.format`, `toggleMark`, `toggleNode`) belongs to editing, and the toolbar's copy/cut/paste (`clipboard.copyInContext`...) to the clipboard.
- A part of the page (selection, editing, the clipboard, dragging, the camera... and `Page` itself) keeps its reactive state in a private `react` and exposes what others read as plain members (`page.readOnly`, `selection.notes`, `activeElem.exists`, `findAndReplace.active`): outside the part there is one way to read a value, and the compiler refuses `.react`. Notes, arrows and the regions (`PageNote`, `PageArrow`, `PageRoot`) are the page's data, rendered by many views, so their `react` stays public. A state name must not equal a method name (find and replace's `replacing` flag was once `replace`).
- Arrows between regions that sit inside a scrolling (overflow) list are not drawn, on purpose (the maintainer's decision; `isArrowValid` compares island roots). The client imports only types from `@deepnotes/app-server` (a lint rule enforces `import type`), so the server never enters the browser bundle.
- `deserialize` validates the whole payload before it writes (a pasted clipboard is untrusted): indexes in range, every note and arrow placed once, no cycles, arrows only between placed notes.

## Gaps
- Client source is organised by feature, not by kind: `apps/client/src/features/<feature>/` holds a feature's model, views, API calls and helpers together (`canvas` = the page editor with its notes, arrows, regions, selection, camera and views; `pages`, `groups`, `notifications`, `toolbar`, `auth`, `account`, `feedback`, `text-editor`, `marketing`). `core/` is what every feature stands on (realtime client, services, stores, the computed data graph, app runtime state), `shared/` is feature-free UI and utilities (`shared/components` holds the shared Vue components), and `boot/`, `router/`, `stores/`, `layouts/PagesLayout` (the shell) stay as the app's wiring. Put new code in the feature that owns it; a feature may use `core` and `shared`, and should reach another feature through its public files, not its internals.
- `Pages` is the page on screen, the cache of pages, and navigation. The breadcrumb is `pages.path` (`PagePath`: pure rules with an injected source, and a newer arrival wins over an older answer), and the recent and favourite pages are `pages.recents` and `pages.favorites` (`OptimisticIds`: the user's change shows until the server's list changes, and nothing is written while reading); both have specs.
- How a note or an arrow looks is not on the model: `note.style` (`NoteStyle`: colour, cursor, width and height CSS) and `arrow.style` (`ArrowStyle`: the stroke) apply the rules of `note-layout.ts` and `colors.ts`, and templates bind to them. `ElemPage`, the part of the page notes and arrows use, is checked by `test/page-architecture.spec.ts` in both directions: the compiler rejects a missing member and the spec an unused one.
- The old global `internals` is gone. Its parts are `appRuntime` (realtime client, page system, tiptap), `userSession` (keys) and `appStorages`, imported by name; ESLint keeps logic code (page core, composables, data layer, api-interface, utils) from importing them. Data code reads and decrypts through `ClientServices` (`code/services.ts`); `pages/computed/graph.ts` builds every derived keyring and name from it and has a spec over a fake realtime client. Components get the page system with `usePages()` (provided at startup by `boot/pages.universal.ts`). There are no auto-imports and no auto-registered components: every name and component is imported where it is used. The client is type-checked with `vue-tsc` (`pnpm --filter @deepnotes/client run typecheck`, part of `pnpm check` and CI), which also covers the `.vue` files; its tsconfig reads the server's types from source, with the client's `src/` first and the server's as the fallback. Models still import `computed`/`reactive` from Vue directly (they are not Vue-free). There must be one copy of Vue at run time: a computed made by a shared package (`@stdlib/vue` declares Vue as a peer dependency) does not track the data of another copy. The Quasar build dedupes it and `vitest.config.ts` aliases it; `test/slim.spec.ts` fails if the shared packages stop seeing the client's data.
- Durable Objects with open sockets do not hibernate, so they are billed for their open time.

## Source
`apps/*/wrangler.jsonc`, `apps/app-worker/src/**`, `apps/{realtime,collab}-worker/src/**`, `packages/@stdlib/data/src/**`, `packages/@deeplib/data/src/data-hashes/**`, `template.env`
