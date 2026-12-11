// The database migrations: plain SQL files in packages/@deeplib/data/migrations,
// run in name order by Knex's migrator. See the README, "Database" and "Contribute".
//
// Not exported from the package index: it reads files, and the Workers that
// import the index must not bundle it.
import { readdirSync, readFileSync } from 'fs';
import type { Knex } from 'knex';
import { join } from 'path';

export const MIGRATIONS_DIRECTORY = join(__dirname, '..', 'migrations');

const TABLE = 'knex_migrations';

/** A database with this table and no history has the baseline schema already */
const BASELINE_MARKER_TABLE = 'users';

/** `<UTC timestamp, 14 digits>_<what it does>.sql` */
const FILE_NAME = /^(\d{14})_[a-z0-9]+(?:_[a-z0-9]+)*\.sql$/;

/** For `CREATE INDEX CONCURRENTLY` and the like, which refuse a transaction */
const NO_TRANSACTION = /^--\s*migrate:no-transaction\s*$/m;

/** A migration waits this long for a lock, instead of queueing every query behind it */
const LOCK_TIMEOUT = '15s';

export class MigrationError extends Error {}

export function listMigrationFiles(directory = MIGRATIONS_DIRECTORY) {
  const names = readdirSync(directory)
    .filter((name) => !name.startsWith('.'))
    .sort();

  const timestamps = new Set<string>();

  for (const name of names) {
    const match = FILE_NAME.exec(name);

    if (match == null) {
      throw new MigrationError(
        `"${name}" is not a valid migration name: use <14-digit UTC timestamp>_<snake_case>.sql, e.g. 20261204123000_add_x.sql`,
      );
    }

    if (timestamps.has(match[1])) {
      throw new MigrationError(
        `Two migrations share the timestamp ${match[1]}`,
      );
    }

    timestamps.add(match[1]);
  }

  return names;
}

/**
 * A `CREATE INDEX CONCURRENTLY` that fails leaves an index that is never used,
 * which `IF NOT EXISTS` takes for done on the next run: don't record that.
 */
async function assertNoInvalidIndex(knex: Knex) {
  const { rows } = await knex.raw(
    `SELECT c.relname FROM pg_index i
     JOIN pg_class c ON c.oid = i.indexrelid
     WHERE NOT i.indisvalid AND c.relnamespace = 'public'::regnamespace`,
  );

  if (rows.length > 0) {
    const names = rows.map((row: { relname: string }) => row.relname);

    throw new MigrationError(
      `Invalid index (a concurrent build failed): ${names.join(
        ', ',
      )}. Drop it and migrate again.`,
    );
  }
}

function createSource(directory: string, adopted: string | null) {
  return {
    getMigrations: async () => listMigrationFiles(directory),
    getMigrationName: (name: string) => name,
    getMigration: async (name: string) => {
      if (name === adopted) {
        // Recorded as applied, nothing is run
        return { up: async () => {}, down: async () => {} };
      }

      const sql = readFileSync(join(directory, name), 'utf8');

      if (sql.trim() === '') {
        throw new MigrationError(`${name} is empty`);
      }

      const transaction = !NO_TRANSACTION.test(sql);

      return {
        config: { transaction },
        up: async (knex: Knex) => {
          if (transaction) {
            await knex.raw(`SET LOCAL lock_timeout = '${LOCK_TIMEOUT}'`);
          }

          // Knex reads every "?" as a binding, even with none given: escape
          // them, or jsonb operators (? ?| ?&) become $1
          await knex.raw(sql.replace(/\?/g, '\\?'));

          if (!transaction) {
            await assertNoInvalidIndex(knex);
          }
        },
        // Forward only: a rollback of a production database is a new migration
        down: async () => {
          throw new MigrationError(`${name} cannot be rolled back`);
        },
      };
    },
  };
}

export async function getAppliedMigrations(knex: Knex): Promise<string[]> {
  // Never creates the bookkeeping tables, so it is safe on any database
  if (!(await knex.schema.hasTable(TABLE))) {
    return [];
  }

  const rows = await knex(TABLE).select('name').orderBy('id');

  return rows.map((row: { name: string }) => row.name);
}

export async function getMigrationStatus(
  knex: Knex,
  directory = MIGRATIONS_DIRECTORY,
) {
  const files = listMigrationFiles(directory);
  const applied = await getAppliedMigrations(knex);

  const missing = applied.filter((name) => !files.includes(name));

  if (missing.length > 0) {
    throw new MigrationError(
      `The database has migrations this code does not know (${missing.join(
        ', ',
      )}). Deploy the code that has them first.`,
    );
  }

  return {
    applied,
    pending: files.filter((name) => !applied.includes(name)),
  };
}

async function hasBaselineSchema(knex: Knex) {
  return knex.schema.hasTable(BASELINE_MARKER_TABLE);
}

/** Runs every pending migration, oldest first. Returns their names. */
export async function runMigrations(
  knex: Knex,
  directory = MIGRATIONS_DIRECTORY,
): Promise<string[]> {
  const { applied, pending } = await getMigrationStatus(knex, directory);

  if (pending.length === 0) {
    return [];
  }

  // The first migration creates everything. On a database that has the tables
  // already (production, an older self-hosted install), it would fail, or on
  // a different schema do harm: make the operator say the schema matches.
  if (applied.length === 0 && (await hasBaselineSchema(knex))) {
    throw new MigrationError(
      `This database already has tables but no migration history. If its schema is the one of ${pending[0]}, record that migration without running it: pnpm db:migrate --adopt ${pending[0]}`,
    );
  }

  const [, names] = await knex.migrate.latest({
    migrationSource: createSource(directory, null),
  });

  return names;
}

/**
 * Records the oldest pending migration as applied without running it, for a
 * database that already has its effect (production when migrations started).
 * Checking that the schema really matches is up to the operator.
 */
export async function adoptMigration(
  knex: Knex,
  name: string,
  directory = MIGRATIONS_DIRECTORY,
) {
  const { pending } = await getMigrationStatus(knex, directory);

  if (pending[0] !== name) {
    throw new MigrationError(
      pending.length === 0
        ? `Nothing to adopt: every migration is recorded`
        : `Only the oldest pending migration can be adopted, and it is ${pending[0]}`,
    );
  }

  await knex.migrate.up({ migrationSource: createSource(directory, name) });
}
