// pnpm db:migrate              run the pending migrations
// pnpm db:migrate --status     list the applied and pending ones (changes nothing)
// pnpm db:migrate --adopt <name>   record the oldest pending one without running it
//
// Reads the database from the same POSTGRES_* variables as the services, or from
// the checkout's `.env` when the environment names none.
import Knex from 'knex';
import { join } from 'path';

import { loadLocalEnvFile } from './env-file';
import {
  adoptMigration,
  getMigrationStatus,
  MigrationError,
  runMigrations,
} from './migrate';
import { getKnexConfig } from './postgres';

async function main() {
  const args = process.argv.slice(2);
  const adoptIndex = args.indexOf('--adopt');

  if (adoptIndex >= 0 && args[adoptIndex + 1] == null) {
    throw new MigrationError('--adopt needs the name of a migration');
  }

  const adoptValueIndex = adoptIndex >= 0 ? adoptIndex + 1 : -1;
  const unknown = args.filter(
    (arg, i) =>
      arg !== '--status' && arg !== '--adopt' && i !== adoptValueIndex,
  );

  if (unknown.length > 0) {
    throw new MigrationError(`Unknown argument: ${unknown.join(' ')}`);
  }

  // The repository root, from dist/
  if (loadLocalEnvFile(join(__dirname, '../../../../.env'))) {
    console.log('Database settings read from .env');
  }

  const knex = Knex({
    ...getKnexConfig(),
    // A migration is one session of work; keep it from taking connections
    pool: { min: 0, max: 2 },
    acquireConnectionTimeout: 30_000,
  });

  try {
    if (args.includes('--status')) {
      const { applied, pending } = await getMigrationStatus(knex);

      console.log(`applied (${applied.length}): ${applied.join(', ') || '-'}`);
      console.log(`pending (${pending.length}): ${pending.join(', ') || '-'}`);
    } else if (adoptIndex >= 0) {
      await adoptMigration(knex, args[adoptValueIndex]);

      console.log(`recorded as applied, not run: ${args[adoptValueIndex]}`);
    } else {
      const names = await runMigrations(knex);

      console.log(
        names.length === 0
          ? 'Database is up to date'
          : `Applied ${names.length}: ${names.join(', ')}`,
      );
    }
  } finally {
    await knex.destroy();
  }
}

main().catch((error) => {
  // Never print the connection settings: a failed connect can echo them
  console.error(
    error instanceof MigrationError
      ? `Migration error: ${error.message}`
      : `Migration failed: ${error?.message ?? error}`,
  );

  process.exit(1);
});
