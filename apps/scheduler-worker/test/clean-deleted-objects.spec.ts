// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import type { WithUserLock } from '@deeplib/data';
import { randomBytes } from 'crypto';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { groupFixture, newId } from './support/fixtures';

const enabled = process.env.INTEGRATION_TESTS === 'true';
const DAY = 24 * 60 * 60 * 1000;

describe.skipIf(!enabled)('permanent deletion of pages and groups', () => {
  let knex: any;
  let clean: (
    options?: { now?: Date; batchSize?: number },
    withUserLock?: WithUserLock,
  ) => Promise<boolean>;
  let userLock: WithUserLock;
  let createGroup: ReturnType<typeof groupFixture>;

  const ago = (days: number) => new Date(Date.now() - days * DAY);

  const exists = async (table: string, id: string) =>
    (await knex(table).where('id', id).first()) != null;

  beforeAll(async () => {
    const sodium = (await import('libsodium-wrappers-sumo')).default;
    await sodium.ready;

    vi.stubEnv(
      'USER_EMAIL_ENCRYPTION_KEY',
      Buffer.alloc(32, 1).toString('base64'),
    );
    vi.stubEnv('USER_EMAIL_SECRET', 'test-secret');
    Object.assign(process.env, { POSTGRES_SSL: 'false' });

    const support = await import('./support/data');
    support.getKnex();
    knex = (await import('@deeplib/db')).UserModel.knex();
    createGroup = groupFixture(knex);

    const { cleanDeletedObjects } = await import('@deeplib/data');

    const { knexRunner } = await import('@stdlib/db');
    const { PostgresLocker, usingLocks } = await import('@stdlib/locks');
    const locker = new PostgresLocker(knexRunner(knex));

    userLock = (userId, action) =>
      usingLocks(locker, [`user-lock:${userId}`], action);

    clean = (options, withUserLock = userLock) =>
      cleanDeletedObjects(support.dataAbstraction(), withUserLock, options);
  });

  beforeEach(async () => {
    await knex('group_members').delete();
    await knex('users').delete();
    await knex('pages').delete();
    await knex('groups').delete();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await knex?.destroy();
  });

  it('removes what is due and keeps everything else', async () => {
    const duePage = await createGroup({ pageDeletedDaysAgo: 1 });
    const futurePage = await createGroup({ pageDeletedDaysAgo: -5 });
    const dueGroup = await createGroup({ groupDeletedDaysAgo: 1 });
    const untouched = await createGroup({});

    expect(await clean()).toBe(true);

    expect(await exists('pages', duePage.pageId)).toBe(false);
    // Only the page was due, so its group stays
    expect(await exists('groups', duePage.groupId)).toBe(true);

    expect(await exists('pages', futurePage.pageId)).toBe(true);
    expect(await exists('groups', futurePage.groupId)).toBe(true);

    // A group that is due takes its pages with it
    expect(await exists('groups', dueGroup.groupId)).toBe(false);
    expect(await exists('pages', dueGroup.pageId)).toBe(false);

    expect(await exists('pages', untouched.pageId)).toBe(true);
    expect(await exists('groups', untouched.groupId)).toBe(true);
  });

  it('uses the given instant, not the clock', async () => {
    const page = await createGroup({ pageDeletedDaysAgo: -2 });

    expect(await clean({ now: new Date(Date.now() + DAY) })).toBe(true);
    expect(await exists('pages', page.pageId)).toBe(true);

    expect(await clean({ now: new Date(Date.now() + 3 * DAY) })).toBe(true);
    expect(await exists('pages', page.pageId)).toBe(false);
  });

  it('works through a backlog bigger than one batch, and a second run finds nothing', async () => {
    const groups = [];

    for (let i = 0; i < 4; i++) {
      groups.push(await createGroup({ groupDeletedDaysAgo: 2, extraPages: 1 }));
    }

    const keep = await createGroup({});

    expect(await clean({ batchSize: 3 })).toBe(true);

    for (const group of groups) {
      expect(await exists('groups', group.groupId)).toBe(false);

      for (const id of group.pageIds) {
        expect(await exists('pages', id)).toBe(false);
      }
    }

    expect(await exists('groups', keep.groupId)).toBe(true);
    expect(await exists('pages', keep.pageId)).toBe(true);

    expect(await clean({ batchSize: 3 })).toBe(true);
  });

  const slots = async (userId?: string) =>
    (await knex('users').where('id', userId).first()).num_free_pages;

  it('gives back the slot of a free page that expired in the trash', async () => {
    const owner = await createGroup({
      pageDeletedDaysAgo: 1,
      free: true,
      ownerSlots: 5,
    });

    expect(await clean()).toBe(true);
    expect(await slots(owner.userId)).toBe(4);

    // Nothing is left to give back
    expect(await clean()).toBe(true);
    expect(await slots(owner.userId)).toBe(4);
  });

  it('gives back nothing for pages that were not free, or are not due', async () => {
    const notFree = await createGroup({
      pageDeletedDaysAgo: 1,
      free: false,
      ownerSlots: 5,
    });
    const notDue = await createGroup({
      pageDeletedDaysAgo: -3,
      free: true,
      ownerSlots: 5,
    });

    expect(await clean()).toBe(true);
    expect(await slots(notFree.userId)).toBe(5);
    expect(await slots(notDue.userId)).toBe(5);
  });

  it('never takes the counter below zero', async () => {
    const owner = await createGroup({
      pageDeletedDaysAgo: 1,
      free: true,
      ownerSlots: 0,
    });

    expect(await clean()).toBe(true);
    expect(await slots(owner.userId)).toBe(0);
  });

  it("waits for the user's lock before counting the slots", async () => {
    const owner = await createGroup({
      pageDeletedDaysAgo: 1,
      free: true,
      ownerSlots: 5,
    });
    // The job is not part of the request below: started from out here, it does
    // not inherit its lock
    let start!: () => void;
    const done = new Promise<void>((resolve) => (start = resolve)).then(() =>
      clean(),
    );

    // A request creating a page: it holds the lock, reads, and writes later
    await userLock(owner.userId as string, async () => {
      const used = await slots(owner.userId);

      start();
      await new Promise((resolve) => setTimeout(resolve, 500));

      await knex('users')
        .where('id', owner.userId)
        .update({ num_free_pages: used + 1 });
    });

    expect(await done).toBe(true);
    expect(await slots(owner.userId)).toBe(5);
  });

  it('does not give back a slot that a request just gave back', async () => {
    const owner = await createGroup({
      pageDeletedDaysAgo: 1,
      free: true,
      ownerSlots: 5,
    });

    // Permanent deletion gets the lock first, after the job listed the page
    await clean(undefined, async (userId, action) => {
      await knex('pages').where('id', owner.pageId).update({ free: false });
      await knex('users').where('id', userId).update({ num_free_pages: 4 });
      await userLock(userId, action);
    });

    expect(await slots(owner.userId)).toBe(4);
    expect(await exists('pages', owner.pageId)).toBe(false);
  });
});
