// Gives each test file a database of its own, cloned from the migrated one, so
// that files can run at the same time (see vitest.config.ts). Only used by
// scripts/test-integration.sh: the clone is made from the template database
// `POSTGRES_DATABASE`, which nothing may be connected to meanwhile.
import { randomBytes } from 'crypto';
import Knex from 'knex';
import { afterAll } from 'vitest';

import { getKnexConfig } from '../../src/postgres';

const template = process.env.POSTGRES_DATABASE;

if (process.env.INTEGRATION_TESTS === 'true' && template != null) {
  const config = getKnexConfig() as any;

  // Databases are created and dropped from another one
  const admin = Knex({
    ...config,
    connection: { ...config.connection, database: 'postgres' },
    pool: { min: 0, max: 1 },
  });

  const name = `${template}_${randomBytes(6).toString('hex')}`;

  try {
    await admin.raw('CREATE DATABASE ?? TEMPLATE ??', [name, template]);
  } finally {
    await admin.destroy();
  }

  process.env.POSTGRES_DATABASE = name;

  afterAll(async () => {
    const dropper = Knex({
      ...config,
      connection: { ...config.connection, database: 'postgres' },
      pool: { min: 0, max: 1 },
    });

    try {
      // FORCE: a test that left its pool open must not keep the database
      await dropper.raw('DROP DATABASE IF EXISTS ?? WITH (FORCE)', [name]);
    } finally {
      await dropper.destroy();
    }
  });
}
