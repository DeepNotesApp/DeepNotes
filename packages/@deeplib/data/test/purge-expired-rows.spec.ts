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

  it('removes sessions a week after they ended', async () => {
    const { purgeExpiredRows } = await import('../src/jobs');
    const id = () => randomBytes(16).toString('base64url').slice(0, 21);
    const userId = id();
    const deviceId = id();
    const daysAgo = (days: number) =>
      new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    await knex('users').insert({
      id: userId,
      starting_page_id: id(),
      personal_group_id: id(),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_symmetric_keyring: Buffer.alloc(1),
      encrypted_default_arrow: Buffer.alloc(1),
      encrypted_default_note: Buffer.alloc(1),
      encrypted_rehashed_login_hash: Buffer.alloc(1),
      encrypted_email: randomBytes(8),
      email_hash: randomBytes(32),
    });
    await knex('devices').insert({
      id: deviceId,
      user_id: userId,
      hash: randomBytes(8),
    });

    const [ended, recent] = [id(), id()];

    await knex('sessions').insert(
      [
        [ended, daysAgo(8)],
        [recent, daysAgo(6)],
      ].map(([sessionId, expiration]) => ({
        id: sessionId,
        user_id: userId,
        device_id: deviceId,
        expiration_date: expiration,
        encryption_key: Buffer.alloc(1),
        refresh_code: id(),
      })),
    );

    await purgeExpiredRows(knexRunner(knex));

    expect(
      (await knex('sessions').where('user_id', userId).select('id')).map(
        (row: any) => row.id,
      ),
    ).toEqual([recent]);
    // The device stays: it is how a browser that signed in before is known
    expect(await knex('devices').where('id', deviceId)).toHaveLength(1);

    await knex('users').where('id', userId).delete();
  });
});
