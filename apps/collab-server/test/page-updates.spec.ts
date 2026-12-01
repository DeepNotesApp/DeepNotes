// Needs a throwaway KeyDB and Postgres: run it with scripts/test-integration.sh
import { bytesToBase64 } from '@stdlib/base64';
import { randomBytes } from 'crypto';
import { pack } from 'msgpackr';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('collab page update persistence', () => {
  let redis: any;
  let PageUpdateModel: any;
  let bufferizePageUpdate: any;
  let flushing: typeof import('../src/update-flushing');
  let recovery: typeof import('../src/orphaned-updates');

  const newId = () => randomBytes(16).toString('base64url').slice(0, 21);
  const bufferKey = (pageId: string) => `page-update-buffer:{${pageId}}`;
  const data = (text: string) => new Uint8Array(Buffer.from(text));

  async function createPage() {
    const [groupId, pageId] = [newId(), newId()];
    const knex = PageUpdateModel.knex();

    await knex('groups').insert({
      id: groupId,
      main_page_id: pageId,
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
    });
    await knex('pages').insert({
      id: pageId,
      group_id: groupId,
      encrypted_relative_title: Buffer.alloc(1),
      encrypted_absolute_title: Buffer.alloc(1),
      encrypted_symmetric_keyring: Buffer.alloc(1),
    });

    return pageId;
  }

  /** Buffers updates the way an instance that then died would have left them */
  async function leaveInBuffer(pageId: string, indexes: number[]) {
    await redis.rpush(
      bufferKey(pageId),
      ...indexes.map((index) =>
        pack([index, bytesToBase64(data(`update ${index}`))]),
      ),
    );
  }

  const storedIndexes = async (pageId: string) =>
    (
      await PageUpdateModel.query().where('page_id', pageId).orderBy('index')
    ).map((update: any) => Number(update.index));

  beforeAll(async () => {
    Object.assign(process.env, { POSTGRES_SSL: 'false' });

    (await import('../src/data/knex')).initKnex();
    redis = (await import('../src/data/redis')).getRedis();
    PageUpdateModel = (await import('@deeplib/db')).PageUpdateModel;
    bufferizePageUpdate = (
      await import('../src/data/redis/bufferize-page-update')
    ).bufferizePageUpdate;
    flushing = await import('../src/update-flushing');
    recovery = await import('../src/orphaned-updates');
  });

  afterAll(async () => {
    flushing.flushPageUpdatesThrottled.cancel();
    await redis.quit();
    await PageUpdateModel.knex().destroy();
  });

  it('continues numbering when only unsaved updates are left', async () => {
    const pageId = await createPage();
    await leaveInBuffer(pageId, [7, 8]);

    // The index counter expired, but the buffer is still there
    await expect(bufferizePageUpdate(pageId, null, data('new'))).resolves.toBe(
      9,
    );
  });

  it('asks for the stored index when nothing is cached', async () => {
    const pageId = await createPage();

    await expect(
      bufferizePageUpdate(pageId, null, data('a')),
    ).resolves.toBeNull();
    await expect(bufferizePageUpdate(pageId, 41, data('a'))).resolves.toBe(42);
  });

  it('saves buffered updates and empties the buffer', async () => {
    const pageId = await createPage();
    await leaveInBuffer(pageId, [1, 2, 3]);

    flushing.updateBufferPageIdsSet.add(pageId);
    await flushing.flushPageUpdates();

    expect(await storedIndexes(pageId)).toEqual([1, 2, 3]);
    expect(await redis.llen(bufferKey(pageId))).toBe(0);
  });

  it('saves other pages when one page was deleted', async () => {
    const deleted = newId();
    const pageId = await createPage();
    await leaveInBuffer(deleted, [1]);
    await leaveInBuffer(pageId, [1]);

    flushing.updateBufferPageIdsSet.add(deleted).add(pageId);
    await flushing.flushPageUpdates();

    expect(await storedIndexes(pageId)).toEqual([1]);
    expect(flushing.updateBufferPageIdsSet.has(deleted)).toBe(false);
    expect(await redis.ttl(bufferKey(deleted))).toBeGreaterThan(0);
  });

  it('keeps updates that could not be saved and retries them', async () => {
    const tooLong = newId() + 'x'; // The database rejects this page ID
    await leaveInBuffer(tooLong, [1]);

    flushing.updateBufferPageIdsSet.add(tooLong);
    await flushing.flushPageUpdates();

    expect(flushing.updateBufferPageIdsSet.has(tooLong)).toBe(true);
    expect(await redis.llen(bufferKey(tooLong))).toBe(1);

    flushing.updateBufferPageIdsSet.delete(tooLong);
    await redis.del(bufferKey(tooLong));
  });

  it('recovers updates that no instance remembers', async () => {
    const pageId = await createPage();
    await leaveInBuffer(pageId, [1, 2]);

    // A buffer seen for the first time may still be in use
    await recovery.recoverOrphanedPageUpdates();
    expect(flushing.updateBufferPageIdsSet.has(pageId)).toBe(false);

    await recovery.recoverOrphanedPageUpdates();
    expect(flushing.updateBufferPageIdsSet.has(pageId)).toBe(true);

    await flushing.flushPageUpdates();
    expect(await storedIndexes(pageId)).toEqual([1, 2]);
  });
});
