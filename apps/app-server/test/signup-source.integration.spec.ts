// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createUser } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('where a sign-up came from, in the database', () => {
  let knex: any;

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  /** Runs in a transaction that is rolled back, so no other spec sees the user */
  async function withUser<T>(
    fields: Record<string, unknown>,
    check: (trx: any, id: string) => Promise<T>,
  ) {
    const trx = await knex.transaction();

    try {
      const { id } = await createUser(trx);

      if (Object.keys(fields).length > 0) {
        await trx('users').where('id', id).update(fields);
      }

      return await check(trx, id);
    } finally {
      await trx.rollback();
    }
  }

  const read = (trx: any, id: string) =>
    trx('users')
      .where('id', id)
      .select('signup_ref', 'signup_heard_from', 'is_canary')
      .first();

  it('starts as nothing, and not a test identity', async () => {
    await withUser({}, async (trx, id) => {
      expect(await read(trx, id)).toEqual({
        signup_ref: null,
        signup_heard_from: null,
        is_canary: false,
      });
    });
  });

  it('stores a tag and a pick', async () => {
    await withUser(
      { signup_ref: 'hn-show', signup_heard_from: 'hacker-news' },
      async (trx, id) => {
        expect(await read(trx, id)).toMatchObject({
          signup_ref: 'hn-show',
          signup_heard_from: 'hacker-news',
        });
      },
    );
  });

  // Whoever writes the row, the allowlist holds: a check, not only the code that calls it
  it.each(['', 'HN', 'a b', 'a@b.com', 'x'.repeat(33), 'a\n'])(
    'refuses the tag %j',
    async (tag) => {
      await expect(
        withUser({ signup_ref: tag }, async () => undefined),
      ).rejects.toThrow(/users_signup_ref_check/);
    },
  );

  it.each(['', 'Search', 'twitter', 'search '])(
    'refuses the pick %j',
    async (pick) => {
      await expect(
        withUser({ signup_heard_from: pick }, async () => undefined),
      ).rejects.toThrow(/users_signup_heard_from_check/);
    },
  );
});
