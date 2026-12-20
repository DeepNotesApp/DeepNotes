// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createPage, createUser, newId } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

const DAY_MS = 24 * 60 * 60 * 1000;

describe.skipIf(!enabled)('the usage report, read from the database', () => {
  let knex: any;
  let readUsage: (typeof import('@deeplib/data'))['readUsage'];

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    ({ readUsage } = await import('@deeplib/data'));
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  /** What the report says about the people made by `build`, inside a transaction rolled back */
  async function reportFor(
    build: (trx: any, now: Date) => Promise<void>,
    now = new Date('2030-03-15T12:00:00Z'),
  ) {
    const trx = await knex.transaction();

    try {
      // Only the people this test makes
      await trx('users').update({ email_verified: false, is_canary: false });
      await trx('users').update({
        email_verification_expiration_date: new Date(now.getTime() - DAY_MS),
      });

      await build(trx, now);

      return await readUsage(trx, now);
    } finally {
      await trx.rollback();
    }
  }

  async function verifiedUser(trx: any, daysAgo: number, now: Date) {
    const user = await createUser(trx, 'basic');

    await trx('users')
      .where('id', user.id)
      .update({
        email_verified: true,
        creation_date: new Date(now.getTime() - daysAgo * DAY_MS),
      });
    // The row of the personal group is made with the account
    await trx('group_members')
      .where('user_id', user.id)
      .update({
        last_activity_date: new Date(now.getTime() - daysAgo * DAY_MS),
      });

    return user;
  }

  it('reads the tag, the pick and the plan of a verified person, and nothing else', async () => {
    const usage = await reportFor(async (trx, now) => {
      const user = await verifiedUser(trx, 10, now);

      await trx('users').where('id', user.id).update({
        signup_ref: 'hn-show',
        signup_heard_from: 'hacker-news',
        plan: 'pro',
      });
    });

    expect(usage.people).toHaveLength(1);
    expect(usage.people[0]).toEqual({
      createdAt: new Date('2030-03-05T12:00:00Z'),
      lastSeen: new Date('2030-03-05T12:00:00Z'),
      ref: 'hn-show',
      heardFrom: 'hacker-news',
      pro: true,
      extraPages: 0,
    });
  });

  it('takes the latest of a page opened and a session renewed as the last time seen', async () => {
    const usage = await reportFor(async (trx, now) => {
      const user = await verifiedUser(trx, 20, now);

      await trx('group_members')
        .where('user_id', user.id)
        .update({ last_activity_date: new Date(now.getTime() - 8 * DAY_MS) });

      const deviceId = newId();

      await trx('devices').insert({
        id: deviceId,
        user_id: user.id,
        hash: Buffer.from([1]),
      });
      await trx('sessions').insert({
        id: newId(),
        user_id: user.id,
        device_id: deviceId,
        expiration_date: new Date(now.getTime() + DAY_MS),
        encryption_key: Buffer.from([1]),
        refresh_code: newId(),
        last_refresh_date: new Date(now.getTime() - 2 * DAY_MS),
      });
    });

    expect(usage.people[0].lastSeen).toEqual(new Date('2030-03-13T12:00:00Z'));
  });

  it('counts the pages of the personal group besides the first, and not the trashed ones', async () => {
    const usage = await reportFor(async (trx, now) => {
      const user = await verifiedUser(trx, 5, now);

      await createPage(trx, user.groupId);
      await createPage(trx, user.groupId);

      const trashed = await createPage(trx, user.groupId);

      await trx('pages')
        .where('id', trashed)
        .update({ permanent_deletion_date: now });
    });

    expect(usage.people[0].extraPages).toBe(2);
  });

  it('leaves out the test identity and the unverified, and counts them apart', async () => {
    const usage = await reportFor(async (trx, now) => {
      await verifiedUser(trx, 3, now);

      const canary = await verifiedUser(trx, 3, now);

      await trx('users').where('id', canary.id).update({ is_canary: true });

      const waiting = await createUser(trx, 'basic');

      await trx('users')
        .where('id', waiting.id)
        .update({
          email_verified: false,
          email_verification_expiration_date: new Date(now.getTime() + DAY_MS),
        });

      // Link expired: not waiting any more
      const expired = await createUser(trx, 'basic');

      await trx('users')
        .where('id', expired.id)
        .update({
          email_verified: false,
          email_verification_expiration_date: new Date(now.getTime() - DAY_MS),
        });
    });

    expect(usage.people).toHaveLength(1);
    expect(usage.canary).toBe(1);
    expect(usage.awaitingVerification).toBe(1);
  });

  it('finishes on a database of the size of the real one', async () => {
    // Not a benchmark: a plan that fell back to nested scans would not finish
    const started = Date.now();

    await reportFor(async (trx, now) => {
      for (let i = 0; i < 30; i++) {
        await verifiedUser(trx, i, now);
      }
    });

    expect(Date.now() - started).toBeLessThan(10_000);
  });
});
