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
- **Backends are switchable** (`*_BACKEND` settings): production sets every one to `postgres` (locks, page updates, pub/sub via LISTEN/NOTIFY, awareness, rate limits) or `none` (cache). The Redis paths remain in code and are exercised only by `scripts/test-integration.sh`.
- **Locks** serialize multi-step operations per user, group and page.
- **Multi-step WebSockets** (password/email change, key rotation, invitations, moving pages) let the browser decrypt, re-encrypt and send back while the server holds locks.
- **Page storage**: each edit is one encrypted row in `page_updates`; snapshots compact history ([pages.md](pages.md)).
- Stripe is the single source of plan state ([plans.md](plans.md)).

## Data
Schema: SQL files in `packages/@deeplib/data/migrations/` (`pnpm db:migrate`). Tables created by code at runtime: `locks`, `rate_limits`, `pubsub_messages`. Almost every sensitive column is `bytea` ciphertext ([encryption.md](encryption.md)).

## Secrets that matter
Session secrets (`ACCESS_SECRET`, `REFRESH_SECRET`), email pepper (`USER_EMAIL_ENCRYPTION_KEY`, `USER_EMAIL_SECRET`), and the other `*_ENCRYPTION_KEY`s. Losing the encryption keys makes the data they protect unreadable; rotating the email key has a documented fallback procedure. Never commit values; `template.env` lists names.

## Gaps
- `apps/app-server/src/fastify/stripe-webhook.ts` and other Fastify remnants still sit in the library next to Worker code.
- Durable Objects with open sockets do not hibernate, so they are billed for their open time.

## Source
`apps/*/wrangler.jsonc`, `apps/app-worker/src/**`, `apps/{realtime,collab}-worker/src/**`, `packages/@stdlib/data/src/**`, `packages/@deeplib/data/src/data-hashes/**`, `template.env`
