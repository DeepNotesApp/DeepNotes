// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('page updates kept in Postgres', () => {
  let PageUpdateModel: any;
  let bufferizePageUpdate: any;
  let flushPageUpdateBuffer: any;
  let getAllPageUpdates: any;

  const newId = () => randomBytes(16).toString('base64url').slice(0, 21);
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

  beforeAll(async () => {
    Object.assign(process.env, {
      POSTGRES_SSL: 'false',
      PAGE_UPDATES_BACKEND: 'postgres',
    });

    (await import('../src/data/knex')).initKnex();
    PageUpdateModel = (await import('@deeplib/db')).PageUpdateModel;
    bufferizePageUpdate = (
      await import('../src/data/redis/bufferize-page-update')
    ).bufferizePageUpdate;
    flushPageUpdateBuffer = (
      await import('../src/data/redis/flush-page-update-buffer')
    ).flushPageUpdateBuffer;
    getAllPageUpdates = (await import('@deeplib/data')).getAllPageUpdates;
  });

  afterAll(async () => {
    delete process.env.PAGE_UPDATES_BACKEND;
    await PageUpdateModel.knex().destroy();
  });

  it('numbers updates from 1 and stores them at once', async () => {
    const pageId = await createPage();

    expect(await bufferizePageUpdate(pageId, null, data('a'))).toBe(1);
    expect(await bufferizePageUpdate(pageId, null, data('b'))).toBe(2);

    const stored = await PageUpdateModel.query()
      .where('page_id', pageId)
      .orderBy('index');
    expect(stored.map((update: any) => Number(update.index))).toEqual([1, 2]);
  });

  it('continues after the stored updates', async () => {
    const pageId = await createPage();
    await PageUpdateModel.query().insert({
      page_id: pageId,
      index: 41,
      encrypted_data: Buffer.from('x'),
    });

    expect(await bufferizePageUpdate(pageId, null, data('y'))).toBe(42);
  });

  it('gives every concurrent update its own index', async () => {
    const pageId = await createPage();

    const indexes = await Promise.all(
      Array.from({ length: 15 }, (_, i) =>
        bufferizePageUpdate(pageId, null, data(`u${i}`)),
      ),
    );

    expect([...indexes].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 15 }, (_, i) => i + 1),
    );
  });

  it('reads updates in order, without Redis', async () => {
    const pageId = await createPage();
    await bufferizePageUpdate(pageId, null, data('first'));
    await bufferizePageUpdate(pageId, null, data('second'));

    // A Redis that was never reachable proves the read doesn't use it
    const updates = await getAllPageUpdates(pageId, undefined);

    expect(updates.map(([index]: number[]) => index)).toEqual([1, 2]);
    expect(Buffer.from(updates[1][1]).toString()).toBe('second');
  });

  it('has no Redis buffer to trim', async () => {
    await expect(flushPageUpdateBuffer(newId(), 5)).resolves.toBeUndefined();
  });
});
