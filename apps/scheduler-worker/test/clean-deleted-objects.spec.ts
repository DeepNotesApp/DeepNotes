// Needs a throwaway KeyDB and Postgres: run it with scripts/test-integration.sh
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

const enabled = process.env.INTEGRATION_TESTS === 'true';
const DAY = 24 * 60 * 60 * 1000;

describe.skipIf(!enabled)('permanent deletion of pages and groups', () => {
  let knex: any;
  let redis: any;
  let clean: (options?: { now?: Date; batchSize?: number }) => Promise<boolean>;

  const newId = () => randomBytes(16).toString('base64url').slice(0, 21);
  const ago = (days: number) => new Date(Date.now() - days * DAY);

  /** A group with one page. `groupDue`/`pageDue` set the deletion dates. */
  async function createGroup(options: {
    groupDeletedDaysAgo?: number;
    pageDeletedDaysAgo?: number;
    extraPages?: number;
    /** Makes it the personal group of a new user holding this many slots. */
    ownerSlots?: number;
    free?: boolean;
  }) {
    const groupId = newId();
    const pageId = newId();
    const dates = (days?: number) =>
      days == null ? {} : { permanent_deletion_date: ago(days) };

    await knex('groups').insert({
      id: groupId,
      main_page_id: pageId,
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
      ...dates(options.groupDeletedDaysAgo),
    });

    const pageIds = [pageId];
    let userId: string | undefined;

    if (options.ownerSlots != null) {
      userId = newId();

      await knex('users').insert({
        id: userId,
        starting_page_id: pageId,
        personal_group_id: groupId,
        public_keyring: Buffer.alloc(1),
        encrypted_private_keyring: Buffer.alloc(1),
        encrypted_symmetric_keyring: Buffer.alloc(1),
        encrypted_default_arrow: Buffer.alloc(1),
        encrypted_default_note: Buffer.alloc(1),
        encrypted_email: randomBytes(8),
        email_hash: randomBytes(8),
        encrypted_rehashed_login_hash: Buffer.alloc(1),
        num_free_pages: options.ownerSlots,
      });

      await knex('groups').where('id', groupId).update({ user_id: userId });
    }

    for (let i = 0; i < (options.extraPages ?? 0); i++) {
      pageIds.push(newId());
    }

    for (const [index, id] of pageIds.entries()) {
      await knex('pages').insert({
        id,
        group_id: groupId,
        encrypted_relative_title: Buffer.alloc(1),
        encrypted_absolute_title: Buffer.alloc(1),
        encrypted_symmetric_keyring: Buffer.alloc(1),
        free: options.free ?? null,
        ...(index === 0 ? dates(options.pageDeletedDaysAgo) : {}),
      });
    }

    return { groupId, pageId, pageIds, userId };
  }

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
    redis = support.getRedis();

    const { cleanDeletedObjects } = await import('@deeplib/data');

    clean = (options) =>
      cleanDeletedObjects(support.dataAbstraction(), options);
  });

  beforeEach(async () => {
    await knex('group_members').delete();
    await knex('users').delete();
    await knex('pages').delete();
    await knex('groups').delete();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await redis?.quit();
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
});
