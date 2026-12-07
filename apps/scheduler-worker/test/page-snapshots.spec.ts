// Needs a throwaway KeyDB and Postgres: run it with scripts/test-integration.sh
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

// docs/ground-truth/pages.md, "History (Pro)": the newest 10 snapshots are
// always kept, older ones go once they are over 14 days old
describe.skipIf(!enabled)('page snapshot retention', () => {
  let knex: any;
  let redis: any;
  let createGroup: ReturnType<typeof groupFixture>;
  let take: (pageId: string, type?: string) => Promise<void>;
  let infos: (pageId: string) => Promise<{ id: string; type: string }[]>;

  const ago = (days: number) => new Date(Date.now() - days * DAY);

  /** Snapshots that already exist, `ages` days old (written before the first read, so nothing is cached). */
  async function seed(pageId: string, ages: number[]) {
    for (const age of ages) {
      await knex('page_snapshots').insert({
        id: newId(),
        page_id: pageId,
        creation_date: ago(age),
        encrypted_data: Buffer.alloc(1),
        encrypted_symmetric_key: Buffer.alloc(1),
        type: 'periodic',
      });
    }
  }

  const stored = async (pageId: string) =>
    (await knex('page_snapshots').where('page_id', pageId)).length;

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
    createGroup = groupFixture(knex);

    const { insertPageSnapshot } = await import('@deeplib/data');
    const data = support.dataAbstraction();

    take = async (pageId, type = 'manual') => {
      await data.transaction(async (dtrx) => {
        await insertPageSnapshot({
          dataAbstraction: data,
          pageId,
          authorId: newId(),
          encryptedSymmetricKey: Buffer.alloc(1),
          encryptedData: Buffer.alloc(1),
          type: type as any,
          dtrx,
        });
      });
    };

    infos = async (pageId) =>
      await data.hget('page-snapshots', pageId, 'infos');
  });

  beforeEach(async () => {
    await knex('page_snapshots').delete();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await redis?.quit();
    await knex?.destroy();
  });

  it('forgets the list of a page that is purged, and its snapshots go with it', async () => {
    const { pageId } = await createGroup({ pageDeletedDaysAgo: 1 });

    await take(pageId);
    expect((await infos(pageId)).length).toBe(1);

    const { cleanDeletedObjects } = await import('@deeplib/data');
    const support = await import('./support/data');

    // No page here holds a free slot
    await cleanDeletedObjects(support.dataAbstraction(), (_userId, action) =>
      action(),
    );

    expect(await stored(pageId)).toBe(0);
    expect(await infos(pageId)).toBeUndefined();
  });

  it('lists the newest first, with their kind', async () => {
    const { pageId } = await createGroup({});

    await take(pageId, 'manual');
    await take(pageId, 'pre-restore');

    const list = await infos(pageId);

    expect(list.map((info) => info.type)).toEqual(['pre-restore', 'manual']);
  });

  it('keeps everything while there are 10 or fewer, however old', async () => {
    const { pageId } = await createGroup({});

    await seed(pageId, [400, 300, 200, 100, 50, 40, 30, 20, 15]);
    await take(pageId);

    expect(await stored(pageId)).toBe(10);
    expect((await infos(pageId)).length).toBe(10);
  });

  it('drops the snapshots over 14 days old once there are more than 10', async () => {
    const { pageId } = await createGroup({});

    // 9 recent, then 3 old
    await seed(pageId, [1, 2, 3, 4, 5, 6, 7, 8, 9, 20, 30, 40]);
    await take(pageId);

    // 13 in total: 3 old ones go, but the newest 10 are never touched
    expect(await stored(pageId)).toBe(10);

    const ages = (await knex('page_snapshots').where('page_id', pageId)).map(
      (row: any) => (Date.now() - row.creation_date.getTime()) / DAY,
    );

    expect(Math.max(...ages)).toBeLessThan(14);
  });

  it('keeps recent snapshots beyond 10: only age removes them', async () => {
    const { pageId } = await createGroup({});

    await seed(pageId, [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
    await take(pageId);

    expect(await stored(pageId)).toBe(13);
  });

  it('stops at the first snapshot that is not old enough', async () => {
    const { pageId } = await createGroup({});

    // Oldest is old, the one before it is not: only the oldest goes
    await seed(pageId, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 20]);
    await take(pageId);

    expect(await stored(pageId)).toBe(12);
  });
});
