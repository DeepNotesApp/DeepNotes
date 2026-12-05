# DeepNotes — Technical overview

> **Out of date in one respect:** production runs on Cloudflare Workers (`apps/app-worker`, `realtime-worker`, `collab-worker`, `scheduler-worker`) and Postgres alone. The Node servers (`apps/realtime-server`, `collab-server`, `scheduler`, and the Fastify entry point of `app-server`), their Dockerfiles and KeyDB are described below as they were; they were removed from the repository. `apps/app-server` remains as the library the Worker and the client import. See [SELF_HOSTING.md](./SELF_HOSTING.md).

This document describes the **DeepNotes** codebase: architecture, services, shared libraries, data stores, tooling, and operational concerns. It is aimed at engineers onboarding to the repository or planning changes across the stack.

For product-level context (what DeepNotes is for and how it feels to use), see [NON_TECHNICAL_OVERVIEW.md](./NON_TECHNICAL_OVERVIEW.md).

---

## 1. Product and scope

DeepNotes is an **open source** (AGPL-3.0) application: an **end-to-end encrypted**, **infinite canvas** note system with **deep page nesting**, **realtime collaboration**, and flexible layouts. The public site is [deepnotes.app](https://deepnotes.app).

The repository is a **TypeScript monorepo**: multiple Node.js backend services, a Quasar/Vue web client, and shared packages. There is no single “monolith” binary; production deployments wire the client to several HTTP/WebSocket endpoints.

---

## 2. Monorepo layout

| Mechanism | Role |
|-----------|------|
| **pnpm workspaces** | `package.json` `workspaces`: `apps/**`, `packages/**`; mirrored in `pnpm-workspace.yaml`. |
| **Turbo** | `turbo.json` defines pipelines for `build`, `dev`, `lint`, `repo:build`, etc. Root scripts delegate to `turbo run …`. |
| **TypeScript project references** | `tsconfig.packages.json` builds shared packages and **server apps** (not the Quasar client). Client TS is owned by Quasar/Vite. |
| **Package naming** | Apps: `@deepnotes/*`. Domain libs: `@deeplib/*`. Generic shared libs: `@stdlib/*`. |

**Root scripts (selected):**

- `pnpm run repo:build` — `tsc --build tsconfig.packages.json` then `turbo run repo:build` (compile + path aliasing for referenced packages).
- `pnpm run dev` — `turbo run dev --parallel` (all packages/apps that define `dev`).
- `pnpm run build` — `turbo run build` with dependency graph (`dependsOn: ["^build"]` for `build`).
- `pnpm test` — Vitest (repo root `vitest.config.ts`).

**Tooling:** ESLint (`eslint-config-base`), Prettier, Husky + Commitlint, Syncpack, `standard-version` (changelog skipped in config), patched `dotenv-expand` under `patches/`.

---

## 3. Applications (`apps/`)

### 3.1 `@deepnotes/client` (`apps/client/`)

- **Stack:** Vue 3, **Quasar** (including forked scoped packages such as `@deepnotes/quasar` / `@deepnotes/quasar-app-vite`), **Vite**, **Pinia**, **vue-router**, **vue-i18n**.
- **Editor / collaboration:** Tiptap / ProseMirror, **Yjs**, **y-prosemirror**, **@syncedstore/core**, **lib0** for encoding.
- **API to backend:** **tRPC v10** client (`createTRPCProxyClient`, `httpLink`) targeting `APP_SERVER_URL` (see `template.env` and client `src/code/trpc.ts`). Types are shared from `@deepnotes/app-server` (`AppRouter`).
- **Realtime:** Separate WebSocket client to `REALTIME_SERVER_URL` (e.g. `src/code/areas/realtime/`).
- **Per-page collab:** WebSocket to `COLLAB_SERVER_URL` with a binary protocol (e.g. `src/code/pages/page/collab/websocket.ts`).
- **Targets:** web only, as SSR (`src-ssr`, used in production) or SPA. The desktop and mobile apps were discontinued in December 2026. Env-specific `.env.*` files drive builds (`quasar.config.js`).
- **Crypto on client:** libsodium / related bootstrapping for E2E behavior (server stores ciphertext; see §6).

### 3.2 `@deepnotes/app-server` (`apps/app-server/`)

- **Role:** Primary **HTTP API** and auxiliary **WebSocket** routes on **Fastify**.
- **tRPC:** Router combines `users`, `sessions`, `groups`, `pages` (`src/trpc/router.ts`). Implementation lives under `src/trpc/api/**`. Context (`src/trpc/context.ts`) exposes DB/Redis abstractions, locks, Stripe, etc.
- **Auth:** Cookie-based access/refresh tokens; procedures use helpers such as `authProcedure` (`src/trpc/helpers.ts`) with JWT validation and session invalidation via Redis-backed `dataAbstraction`.
- **Other HTTP:** Stripe webhook, rate limiting, CORS, helmet, raw body where needed for signatures.
- **WebSocket (`@fastify/websocket`):** Sensitive flows (password change, key rotation, group invites, page moves, etc.) under `src/websocket/`.
- **Build/run:** TypeScript build + `tsc-alias`; production bundle via **tsup** (`bundle` script). Dockerfile uses **pnpm** and **pm2** for process management.

### 3.3 `@deepnotes/realtime-server` (`apps/realtime-server/`)

- **Role:** Dedicated **WebSocket** service for live updates / subscriptions (custom protocol using **msgpackr**).
- **Auth:** JWT from cookies on HTTP upgrade (see `src/http-server.ts`).
- **Observability:** Prometheus-compatible **`/metrics`** on the HTTP sidecar (pattern shared with collab-server).

### 3.4 `@deepnotes/collab-server` (`apps/collab-server/`)

- **Role:** **WebSocket** server for **per-page** collaborative editing (Yjs-related stack: `yjs`, `y-protocols`, awareness/update patterns).
- **URL shape:** Client connects to paths such as `…/page:{pageId}` (aligned with client collab module).
- **Metrics:** HTTP server exposes **`/metrics`** for Prometheus scraping.

### 3.5 `@deepnotes/scheduler` (`apps/scheduler/`)

- **Role:** Background worker for **scheduled cleanup** (e.g. purging soft-deleted data) using the same Redis/KeyDB and data abstractions as the app server.

### 3.6 `@deepnotes/manager` (`apps/manager/`)

- **Role:** **Interactive CLI** for operations (Redis hash inspection, user deletion, mail tests, Stripe-related tasks). Not a user-facing HTTP service like the app server.

---

## 4. Shared packages (`packages/`)

### 4.1 `@deeplib/*` (DeepNotes domain)

| Package | Purpose (high level) |
|---------|----------------------|
| `@deeplib/db` | **Objection** models on **Knex** (`UserModel`, `PageModel`, `SessionModel`, etc.). |
| `@deeplib/data` | Domain data helpers: hashing, cache-oriented patterns, integration with **data abstraction** over KeyDB. |
| `@deeplib/mail` | Email sending through Amazon SES. |
| `@deeplib/misc` | Shared enums, roles, small domain utilities (includes tests such as `roles.spec.ts`). |
| `@deeplib/tsconfig` | Shared TS config base for packages. |

### 4.2 `@stdlib/*` (cross-project utilities)

Includes **crypto** (wrapped data, keyrings), **data** (includes data-abstraction plumbing used from app-server context), **db**, **misc**, **vue** (e.g. smart-computed), **testing** (inline/smart mocks), **redlock**, **base64**, **color**, **nestjs** (present; not the center of gravity for the main DeepNotes apps).

### 4.3 Tooling packages

- **`eslint-config-base`** — shared ESLint rules for the workspace.

---

## 5. End-to-end architecture

```mermaid
flowchart LR
  subgraph client [Client Quasar/Vue]
    UI[UI + Pinia]
    TRPC[tRPC client]
    RT[Realtime WS]
    COL[Collab WS]
  end

  subgraph backends [Node services]
    APP[app-server Fastify + tRPC + WS]
    RTS[realtime-server]
    COLS[collab-server]
    SCH[scheduler]
  end

  subgraph data [Data stores]
    PG[(PostgreSQL)]
    KB[(KeyDB / Redis)]
  end

  UI --> TRPC --> APP
  UI --> RT --> RTS
  UI --> COL --> COLS
  APP --> PG
  APP --> KB
  RTS --> KB
  COLS --> KB
  SCH --> KB
  SCH --> PG
```

**Request paths:**

1. **CRUD / business API:** Browser (or SSR server) → **HTTP** → app-server **`/trpc`** → procedures → Postgres + KeyDB via Knex/Objection and `dataAbstraction`.
2. **Live list / presence-style updates:** Client ↔ **realtime-server** WebSocket (JWT on upgrade).
3. **Document collaboration:** Client ↔ **collab-server** WebSocket for a given page (Yjs / SyncedStore stack).

**Separation of concerns:** Durable encrypted blobs and relational metadata live in **Postgres**. **KeyDB** backs fast reads/writes, locking (**redlock**), rate limits, session invalidation flags, and cache-style projections used by tRPC and workers. Exact key naming lives in `@deeplib/data` / `@stdlib/data` and server glue code.

---

## 6. Data model and persistence

### 6.1 PostgreSQL

- **Schema:** versioned SQL migrations in `packages/@deeplib/data/migrations/`, run by `pnpm db:migrate` (see [MIGRATIONS.md](./MIGRATIONS.md)). The baseline enables **`pgcrypto`**, defines **`nanoid()`**, and creates all application tables.
- **ORM:** **Knex 2.3** + **Objection 3** with **`pg`** driver.
- **Major tables** (from the baseline migration): `users`, `sessions`, `devices`, `groups`, `group_members`, `group_join_invitations`, `group_join_requests`, `pages`, `users_pages`, `page_updates`, `page_snapshots`, `page_links`, `notifications`, `users_notifications`.
- **Encryption at rest (server-side):** Many columns are **`bytea`** ciphertext (names, keyrings, page updates/snapshots, etc.); encryption keys are named in `template.env` (per-field keys, distinct from JWT secrets).

### 6.2 KeyDB / Redis

- **Local stack:** `docker-compose.yml` runs **PostgreSQL 15.3** and **KeyDB 6.3.3** with `keydb.conf`; the schema is built by `pnpm db:migrate`.
- **Client:** **ioredis** (scoped **`@deepnotes/ioredis`** in app dependencies).

### 6.3 Object / blob storage

No separate S3-style client is central to the reviewed layout; large content is stored as **encrypted binary in Postgres** (updates/snapshots).

---

## 7. Security, auth, and billing

- **Sessions:** HTTP-only cookies; **fast-jwt** / **jws** on server; **otplib** for 2FA-related flows.
- **WebSocket auth:** Realtime and collab verify **`ACCESS_SECRET`**-signed JWTs (cookie names such as `accessToken` / `loggedIn` on upgrade paths).
- **Crypto libraries:** libsodium (server and client wrappers), Argon2 in browser where applicable, workspace **`@stdlib/crypto`** for key handling patterns.
- **Billing:** **Stripe** in app-server and manager; **@stripe/stripe-js** on client; webhook routes validate provider signatures.

Environment variable **names** and local defaults are documented in **`template.env`** (never commit real secrets).

---

## 8. Local development and builds

Typical flow (from `README.md`):

1. Clone repo, `pnpm install`, `pnpm run dev`. The script (`scripts/dev.mjs`) creates `.env` and the Workers' `.dev.vars`, starts Postgres with Docker, builds the workspace packages and runs the four Workers plus the SPA client.
2. To run only a part: `pnpm run workers:dev` or `pnpm run spa:dev` (from root; the latter filters `@deepnotes/client`).
3. The app URL is **`http://localhost:60379`** (`CLIENT_URL` in `.env`); the Workers allow only that origin.

**Windows note:** README recommends **WSL or Git Bash** for shell compatibility.

**Node version:** Node 22 everywhere (`.nvmrc`, `engines`, Dockerfiles). The locked `msgpackr` breaks on Node 24.

---

## 9. CI/CD

**GitHub Actions** (`.github/workflows/ci.yml`) runs on pushes to `dev` and `main` and on pull requests: type check, lint and tests, plus the browser test of the production images. It deploys nothing. Production deploys from the `main` branch, which Dokploy builds from each app's Dockerfile, **whether or not CI passes**.

---

## 10. Testing

- **Runner:** **Vitest** at repository root.
- **Browser test:** `bash e2e/run.sh` builds the production images and drives the app with Playwright (needs only Docker).
- **Coverage today:** Mostly **unit tests in `@stdlib/*` and `@deeplib/misc`** (e.g. `*.spec.ts` under `packages/@stdlib/testing`, `packages/@stdlib/crypto`, `packages/@stdlib/vue`, `packages/@deeplib/misc`). **App-server and client** automated test coverage is **sparse** relative to codebase size—treat changes there with extra manual verification or add tests locally.

---

## 11. Deployment artifacts

- **Docker:** Each major deployable has a **`Dockerfile`** under `apps/app-server`, `apps/realtime-server`, `apps/collab-server`, `apps/scheduler`, `apps/client` (build context and runtime differ per service).
- **Compose:** `docker-compose.yml` is suitable for **local/dev** dependencies, not a full production topology by itself.
- **Process management:** App-server container example uses **pm2** after `tsup` bundle.
- **Observability:** **prom-client** on collab/realtime HTTP endpoints (`/metrics`); **unilogr** for structured logging in servers.

---

## 12. Licensing

The project is licensed under **GNU AGPL v3** (`LICENSE`). Network-deployed forks and SaaS derivatives have copyleft obligations; verify compliance before embedding or hosting modified versions.

---

## 13. Where to read next

| Topic | Location |
|-------|----------|
| tRPC surface | `apps/app-server/src/trpc/router.ts`, `apps/app-server/src/trpc/api/**` |
| Fastify + plugins + tRPC mount | `apps/app-server/src/fastify/server.ts` |
| Client API boundary | `apps/client/src/code/areas/api-interface/**` |
| DB models | `packages/@deeplib/db/src/models/**` |
| Schema | `packages/@deeplib/data/migrations/` |
| Env template | `template.env` |
| Product narrative | `docs/NON_TECHNICAL_OVERVIEW.md` |

---

## 14. Known gaps and caveats

- **Schema evolution:** forward-only SQL migrations (see [MIGRATIONS.md](./MIGRATIONS.md)); production runs them in the deploy job, before the Workers. The tables `locks`, `rate_limits` and `pubsub_messages` create themselves and are not migrations.
- **Test gap:** Most business logic in `apps/client` and `apps/app-server` lacks Vitest coverage; rely on typecheck, lint, manual QA, or add tests as you touch areas.
- **Runtime versions:** Harmonize Node across Docker, CI, and local dev to avoid subtle native or lockfile mismatches.

This overview reflects the tree as of the document’s authoring; when in doubt, prefer reading the cited paths over this summary.
