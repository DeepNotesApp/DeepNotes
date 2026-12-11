// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { knexRunner } from '@stdlib/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('purge of expired rows', () => {
  let knex: any;

  const prefix = `purge:${randomBytes(6).toString('hex')}:`;

  beforeAll(async () => {
    const { getKnexConfig } = await import('../src/postgres');
    knex = (await import('knex')).default(getKnexConfig());
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  it('removes what has expired and keeps what has not', async () => {
    const { purgeExpiredRows } = await import('../src/jobs');

    await knex.raw(
      `INSERT INTO locks (resource, token, expires_at) VALUES
         (?, 't', now() - interval '1 hour'), (?, 't', now() + interval '1 hour')`,
      [`${prefix}old`, `${prefix}new`],
    );
    await knex.raw(
      `INSERT INTO rate_limits (key, count, expires_at) VALUES
         (?, 1, now() - interval '1 hour'), (?, 1, now() + interval '1 hour')`,
      [`${prefix}old`, `${prefix}new`],
    );

    await purgeExpiredRows(knexRunner(knex));

    for (const [table, column] of [
      ['locks', 'resource'],
      ['rate_limits', 'key'],
    ]) {
      const rows = await knex(table).where(column, 'like', `${prefix}%`);

      expect(rows.map((row: any) => row[column])).toEqual([`${prefix}new`]);
    }
  });
});
