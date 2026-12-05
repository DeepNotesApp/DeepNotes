# Database migrations

The schema lives in `packages/@deeplib/data/migrations/`: plain SQL files, run in
name order by `pnpm db:migrate` (a small runner over Knex's migrator, in
`packages/@deeplib/data/src/migrate.ts`). Knex records what ran in the
`knex_migrations` table. Nothing else creates or changes the schema, with one
exception: the tables `locks`, `rate_limits` and `pubsub_messages` create
themselves (`CREATE UNLOGGED TABLE IF NOT EXISTS`) when a Postgres backend is
used, and are not migrations.

## Everyday use

```console
pnpm db:migrate                  # run what is pending
pnpm db:migrate --status         # list applied and pending; changes nothing
pnpm db:migrate --adopt <name>   # see "Adopting a database that has the schema already"
```

It reads the same `POSTGRES_*` variables as the services (`POSTGRES_URL` works
too). Connect **directly**, not through a transaction pooler. `pnpm run dev`
runs it for you, `scripts/test-integration.sh` and the browser test
(`e2e/run.sh`) run it on their throwaway databases, and the `deploy` job of
`.github/workflows/ci.yml` runs it against production before the Workers.

## Writing a migration

1. Create `packages/@deeplib/data/migrations/<UTC timestamp>_<what>.sql`, for
   example `20261204123000_add_users_nickname.sql` (`date -u +%Y%m%d%H%M%S`).
   Timestamps, not counters: two branches can add migrations at once without
   choosing the same number. A wrong name (or two files with one timestamp)
   fails a test, because it would otherwise be silently skipped or misordered.
2. Write plain SQL: any number of statements, schema-qualified (`public.x`).
   Don't change session settings (`SET search_path`...) outside `SET LOCAL`.
3. Run `pnpm db:migrate` on your database, then update the code (Objection
   models, queries). Both go into the same commit.
4. **Never edit a migration that is in `dev`.** The runner does not look at
   file contents once recorded, so an edit changes only fresh databases, and
   production silently differs from everything else. Fix forward with a new one.

How a run behaves:

- **All pending migrations run in one transaction**: a failure undoes the whole
  run and leaves the database as it was. Each migration waits at most 15 s for
  a lock (`SET LOCAL lock_timeout`), so a blocked `ALTER TABLE` fails the deploy
  instead of freezing every query queued behind it.
- **Forward only.** There is no rollback command. Undoing a change is a new migration.
- A file with a line `-- migrate:no-transaction` runs outside a
  transaction. Needed for `CREATE INDEX CONCURRENTLY`, which Postgres refuses
  inside one. Such a file should hold that single statement (if it fails half
  way, nothing undoes it), and be written to be re-runnable (`IF NOT EXISTS`).
- A database that has migrations the code doesn't know (the code was rolled
  back, or an old branch is deployed) is refused with a clear message.

## Rules for production

The Workers deploy one after another, a deploy can be rolled back
(`wrangler rollback`), and a rollback does **not** undo a migration. So at every
moment, the code that is running must work with the schema that is there:

- **Expand, then contract.** Adding a table or a nullable / defaulted column is
  one release. Removing or renaming something is two or three: ship code that
  stops using it, release, and only then add the migration that drops it.
  Rename = add the new column, copy, switch the code, release, drop the old one.
- Don't add a `NOT NULL` column without a default to a table with rows, don't
  change a column type in place, and don't take long locks (`ALTER TABLE` that
  rewrites a big table: `page_updates`, `page_snapshots`). Plan those on their own.
- Test the migration against data that looks like production, not only an empty
  database: CI builds the schema from nothing, which proves the file runs but not
  that it is quick on millions of rows.
- The database is PostgreSQL 18 in production and 15 in the tests and
  `docker-compose.yml`. Don't use features newer than 15.

## What happens on deploy

A push to `main` runs the `deploy` job: **migrate, then deploy the Workers**. If
the migration fails, the Workers are not deployed: the old code keeps running on
the old schema (the run was one transaction). Fix the migration on `dev`, merge,
push `main` again. The job waits at most 10 minutes. Staging
(`scripts/workers-deploy.sh staging`) does not migrate: run `pnpm db:migrate`
against the staging database first.

## Adopting a database that has the schema already

The first migration, `20231201000000_baseline.sql`, builds the schema from an
empty database. A database made earlier (production, an old self-hosted install,
a local one from the former `postgres-init.sql`) has those tables already, so the
runner **refuses to run** on it, instead of failing half way or doing harm to a
different schema. Once you have checked that its schema is the baseline's, record
the baseline without running it:

```console
psql "$URL" -At -F ' | ' -f scripts/db-schema-inventory.sql > theirs.txt
# the same on a database that `pnpm db:migrate` has just built, then
diff theirs.txt fresh.txt      # only knex_migrations*, locks, rate_limits, pubsub_messages may differ
pnpm db:migrate --adopt 20231201000000_baseline.sql
pnpm db:migrate                # then whatever came after it
```

Only the oldest pending migration can be adopted. A local development database
can simply be recreated instead (`docker compose down -v`, delete `postgres_data`).

Production was adopted on 2026-12-04 after exactly this comparison: it matched,
apart from `locks` and `rate_limits`, which the code creates.

## Why Knex and not Drizzle, Atlas, dbmate...

Knex is already in every service, and the code uses Objection models, so nothing
needs a schema DSL. A tool that generates migrations from a TypeScript schema
(Drizzle, as `docs/RESTART_PLAN.md` imagines) would first need the whole schema
transcribed; that can still be done later, because migrations are plain SQL and
don't depend on how the models are written.
