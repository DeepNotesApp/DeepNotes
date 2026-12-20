// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createUser } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

const DAY_MS = 24 * 60 * 60 * 1000;

describe.skipIf(!enabled)('the alert when sign-ups stop', () => {
  let knex: any;
  let report: (typeof import('@deeplib/data'))['signupSilenceToReport'];

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    ({ signupSilenceToReport: report } = await import('@deeplib/data'));
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  /**
   * What is reported `daysLater` after the last of `signups` sign-ups. In a
   * transaction of its own, rolled back: the other specs' users stay theirs.
   */
  async function reported(daysLater: number, signups: number) {
    const trx = await knex.transaction();

    try {
      await trx('users').update({ email_verified: false });

      const last = new Date('2030-01-31T12:00:00Z');

      for (let i = 0; i < signups; i++) {
        const { id } = await createUser(trx);

        await trx('users')
          .where('id', id)
          .update({
            email_verified: true,
            creation_date: new Date(last.getTime() - i * DAY_MS),
          });
      }

      return await report(trx, {
        now: new Date(last.getTime() + daysLater * DAY_MS),
      });
    } finally {
      await trx.rollback();
    }
  }

  it.each([
    [3, undefined],
    [4, 4],
    [5, undefined],
    [11, 11],
    [18, 18],
  ])('%i days after the last one says %s', async (daysLater, expected) => {
    expect(await reported(daysLater, 20)).toBe(expected);
  });

  it('says nothing on a site where silence is usual', async () => {
    expect(await reported(4, 19)).toBeUndefined();
  });

  it('does not count the test identity of the live check as a sign-up', async () => {
    const trx = await knex.transaction();

    try {
      await trx('users').update({ email_verified: false });

      const now = new Date('2030-01-31T12:00:00Z');

      for (let i = 0; i < 20; i++) {
        const { id } = await createUser(trx);

        await trx('users')
          .where('id', id)
          .update({
            email_verified: true,
            // Real sign-ups end 4 days before now
            creation_date: new Date(now.getTime() - (4 + i) * DAY_MS),
          });
      }

      const { id: canaryId } = await createUser(trx);

      await trx('users').where('id', canaryId).update({
        email_verified: true,
        is_canary: true,
        creation_date: now,
      });

      expect(await report(trx, { now })).toBe(4);
    } finally {
      await trx.rollback();
    }
  });

  it('says nothing before anyone signed up', async () => {
    expect(await reported(4, 0)).toBeUndefined();
  });
});
