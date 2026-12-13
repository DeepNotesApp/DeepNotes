// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// The collab Worker's storage against a real database. The connection is the
// real one; only the socket and the room around it are stand-ins.
import { randomBytes } from 'crypto';
import { decodeServerMessage } from '@deeplib/misc';
import { bytesToBase64 } from '@stdlib/base64';
import { encoding } from 'lib0';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { MergeRequest } from '../src/pending-requests';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('collab storage', () => {
  let knex: any;
  let CollabConnection: typeof import('../src/connection').CollabConnection;
  let insertPageUpdate: typeof import('../src/data').insertPageUpdate;
  let withKnex: <T>(fn: () => T) => T;
  let locker: any;
  let createRoomDataAbstraction: typeof import('../src/data').createRoomDataAbstraction;

  const newId = () => randomBytes(16).toString('base64url').slice(0, 21);
  const bytes = (...values: number[]) => new Uint8Array(values);

  let userId: string;
  let sessionId: string;
  let groupId: string;

  async function createPage() {
    const pageId = newId();

    await knex('pages').insert({
      id: pageId,
      group_id: groupId,
      encrypted_relative_title: Buffer.from([1]),
      encrypted_absolute_title: Buffer.from([2]),
      encrypted_symmetric_keyring: Buffer.from([3]),
    });

    return pageId;
  }

  async function updatesOf(pageId: string) {
    const rows = await knex('page_updates')
      .where('page_id', pageId)
      .orderBy('index');

    // bigint columns come back as strings
    return rows.map((row: any) => [
      Number(row.index),
      Array.from(row.encrypted_data),
    ]);
  }

  /** What the server remembers of a request it made of a page made here */
  const asked = (changes: Partial<MergeRequest> = {}): MergeRequest => ({
    updateIndex: 4,
    pageKeyring: bytes(3),
    rotation: false,
    snapshot: false,
    ...changes,
  });

  function connect(
    pageId: string,
    pending: Map<string, MergeRequest>,
    takesParts = false,
  ) {
    const listeners = new Map<string, (event: any) => unknown>();

    const room = {
      run: (fn: () => unknown) => withKnex(fn),
      locker: () => locker,
      dataAbstraction: createRoomDataAbstraction(),
      addConnection: vi.fn(),
      removeConnection: vi.fn(),
      broadcastExcept: vi.fn(),
      awareness: { add: vi.fn(), list: () => [] },
      addPendingRequest: (id: string, request: MergeRequest) =>
        pending.set(id, request),
      takePendingRequest: (id: string) => {
        const request = pending.get(id);
        pending.delete(id);
        return request;
      },
    };

    const socket = {
      addEventListener: (type: string, listener: any) =>
        listeners.set(type, listener),
      send: vi.fn(),
      close: vi.fn(),
    };

    const connection = new CollabConnection(
      room as any,
      socket as any,
      pageId,
      sessionId,
      takesParts,
    );

    connection.userId = userId;

    return {
      connection,
      room,
      socket,
      receive: (message: Uint8Array) =>
        listeners.get('message')!({ data: message.slice().buffer }),
    };
  }

  /** What the client sends back after the server asked it to merge */
  function response(input: {
    requestId: Uint8Array;
    rotate?: { snapshotKeys: [string, number][] };
    updateIndex: number;
    update: number[];
    snapshot?: boolean;
    snapshotData?: number[];
  }) {
    const encoder = encoding.createEncoder();

    encoding.writeVarUint(encoder, 0); // DOC
    encoding.writeVarUint(encoder, 0); // ALL_UPDATES_UNMERGED_RESPONSE
    encoding.writeVarUint8Array(encoder, input.requestId);

    encoding.writeUint8(encoder, input.rotate ? 1 : 0);

    if (input.rotate) {
      encoding.writeVarUint8Array(encoder, bytes(0x11)); // keyring
      encoding.writeVarUint8Array(encoder, bytes(0x12)); // relative title
      encoding.writeVarUint8Array(encoder, bytes(0x13)); // absolute title
      encoding.writeVarUint(encoder, input.rotate.snapshotKeys.length);

      for (const [id, key] of input.rotate.snapshotKeys) {
        encoding.writeVarString(encoder, id);
        encoding.writeVarUint8Array(encoder, bytes(key));
      }
    }

    encoding.writeVarUint(encoder, input.updateIndex);
    encoding.writeVarUint8Array(encoder, new Uint8Array(input.update));

    encoding.writeUint8(encoder, input.snapshot ? 1 : 0);

    if (input.snapshot) {
      encoding.writeVarUint8Array(encoder, bytes(0x51));
      encoding.writeVarUint8Array(
        encoder,
        new Uint8Array(input.snapshotData ?? [0x52]),
      );
    }

    return encoding.toUint8Array(encoder);
  }

  beforeAll(async () => {
    const [workersKnex, db, locks, mod] = await Promise.all([
      import('@deeplib/workers/knex'),
      import('@stdlib/db'),
      import('@stdlib/locks'),
      import('../src/connection'),
    ]);

    // As the room does: a Knex of its own, used by everything running inside
    knex = workersKnex.createWorkerKnex();
    withKnex = (fn) => workersKnex.withKnex(knex, fn);

    locker = new locks.PostgresLocker(db.knexRunner(knex));

    CollabConnection = mod.CollabConnection;
    const data = await import('../src/data');
    createRoomDataAbstraction = data.createRoomDataAbstraction;

    insertPageUpdate = (pageId, encryptedData) =>
      withKnex(() => data.insertPageUpdate(pageId, encryptedData));

    userId = newId();
    groupId = newId();

    await knex('users').insert({
      id: userId,
      starting_page_id: newId(),
      personal_group_id: newId(),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_symmetric_keyring: Buffer.alloc(1),
      encrypted_default_arrow: Buffer.alloc(1),
      encrypted_default_note: Buffer.alloc(1),
      encrypted_rehashed_login_hash: Buffer.alloc(1),
      email_hash: randomBytes(32),
      encrypted_email: randomBytes(16),
    });

    // A session that does not exist counts as invalidated
    sessionId = newId();

    const deviceId = newId();

    await knex('devices').insert({
      id: deviceId,
      user_id: userId,
      hash: randomBytes(32),
    });

    await knex('sessions').insert({
      id: sessionId,
      user_id: userId,
      device_id: deviceId,
      expiration_date: new Date(Date.now() + 86400_000),
      encryption_key: randomBytes(32),
      refresh_code: newId(),
    });

    const mainPageId = newId();

    await knex('groups').insert({
      id: groupId,
      main_page_id: mainPageId,
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
    });
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  describe('insertPageUpdate', () => {
    it('numbers updates from 1, in order', async () => {
      const pageId = await createPage();

      expect(await insertPageUpdate(pageId, bytes(1))).toBe(1);
      expect(await insertPageUpdate(pageId, bytes(2))).toBe(2);
      expect(await updatesOf(pageId)).toEqual([
        [1, [1]],
        [2, [2]],
      ]);
    });

    it('gives parallel writers distinct, gapless indices, and keeps every update', async () => {
      const pageId = await createPage();

      const indices = await Promise.all(
        Array.from({ length: 30 }, (_, i) =>
          insertPageUpdate(pageId, bytes(i)),
        ),
      );

      expect([...indices].sort((a, b) => a - b)).toEqual(
        Array.from({ length: 30 }, (_, i) => i + 1),
      );

      // Each writer's bytes are stored under the index it was told
      const stored = new Map(await updatesOf(pageId));

      indices.forEach((index, i) => {
        expect(stored.get(index)).toEqual([i]);
      });
    });

    it('does not mix up pages', async () => {
      const [a, b] = [await createPage(), await createPage()];

      await insertPageUpdate(a, bytes(1));
      await insertPageUpdate(a, bytes(2));

      expect(await insertPageUpdate(b, bytes(3))).toBe(1);
    });
  });

  describe('the answer to "here are all updates unmerged"', () => {
    async function setup(request: Partial<MergeRequest> = {}) {
      const pageId = await createPage();
      const pending = new Map<string, MergeRequest>();
      const requestId = bytes(0xaa, 0xbb);

      pending.set(bytesToBase64(requestId), asked(request));

      for (const value of [1, 2, 3, 4]) {
        await insertPageUpdate(pageId, bytes(value));
      }

      // An older snapshot, whose key the client must re-encrypt on rotation
      const [{ id: oldSnapshotId }] = await knex('page_snapshots')
        .insert({
          page_id: pageId,
          encrypted_symmetric_key: Buffer.from([0x01]),
          encrypted_data: Buffer.from([0x02]),
          author_id: userId,
          type: 'manual',
        })
        .returning('id');

      // The editor must be allowed to write
      await knex('group_members')
        .insert({
          user_id: userId,
          group_id: groupId,
          role: 'member',
          encrypted_internal_keyring: Buffer.alloc(1),
        })
        .onConflict(['user_id', 'group_id'])
        .ignore();

      await knex('users').where('id', userId).update({ plan: 'pro' });

      return { pageId, pending, requestId, oldSnapshotId };
    }

    it('merges: older updates go, the merged one takes the index of the last', async () => {
      const { pageId, pending, requestId } = await setup({ updateIndex: 3 });
      const { receive } = connect(pageId, pending);

      await receive(response({ requestId, updateIndex: 3, update: [9, 9] }));

      // 1..3 are merged into one stored at 3; 4 came later and stays
      expect(await updatesOf(pageId)).toEqual([
        [3, [9, 9]],
        [4, [4]],
      ]);
    });

    it('answers a request only once', async () => {
      const { pageId, pending, requestId } = await setup({ updateIndex: 3 });
      const { receive } = connect(pageId, pending);

      await receive(response({ requestId, updateIndex: 3, update: [9] }));
      await receive(response({ requestId, updateIndex: 4, update: [8] }));

      expect(await updatesOf(pageId)).toEqual([
        [3, [9]],
        [4, [4]],
      ]);
    });

    it('ignores an answer to a request the server never made', async () => {
      const { pageId, pending } = await setup();
      const { receive } = connect(pageId, pending);

      await receive(
        response({ requestId: bytes(1, 1), updateIndex: 4, update: [7] }),
      );

      expect((await updatesOf(pageId)).length).toBe(4);
    });

    it('rotates the page key, the titles and the keys of the old snapshots, together with the merge', async () => {
      const { pageId, pending, requestId, oldSnapshotId } = await setup({
        rotation: true,
      });
      const { receive } = connect(pageId, pending);

      await receive(
        response({
          requestId,
          rotate: { snapshotKeys: [[oldSnapshotId, 0x77]] },
          updateIndex: 4,
          update: [9],
        }),
      );

      const [page] = await knex('pages').where('id', pageId);

      expect(Array.from(page.encrypted_symmetric_keyring)).toEqual([0x11]);
      expect(Array.from(page.encrypted_relative_title)).toEqual([0x12]);
      expect(Array.from(page.encrypted_absolute_title)).toEqual([0x13]);

      const [snapshot] = await knex('page_snapshots').where(
        'id',
        oldSnapshotId,
      );

      expect(Array.from(snapshot.encrypted_symmetric_key)).toEqual([0x77]);

      expect(await updatesOf(pageId)).toEqual([[4, [9]]]);
    });

    it.each([
      ['another index than asked', {}, { updateIndex: 3 }],
      ['a rotation nobody asked for', {}, { rotate: { snapshotKeys: [] } }],
      ['a snapshot nobody asked for', {}, { snapshot: true }],
      ['a page whose key changed since', { pageKeyring: bytes(9) }, {}],
    ])('ignores an answer with %s', async (_title, request, answer) => {
      const { pageId, pending, requestId } = await setup(request);
      const { receive } = connect(pageId, pending);

      await receive(
        response({ requestId, updateIndex: 4, update: [9], ...answer }),
      );

      expect((await updatesOf(pageId)).length).toBe(4);

      const [page] = await knex('pages').where('id', pageId);

      expect(Array.from(page.encrypted_symmetric_keyring)).toEqual([3]);
    });

    it('leaves the snapshots of other pages alone when rotating', async () => {
      const other = await setup();
      const { pageId, pending, requestId } = await setup({ rotation: true });
      const { receive } = connect(pageId, pending);

      await receive(
        response({
          requestId,
          rotate: { snapshotKeys: [[other.oldSnapshotId, 0x77]] },
          updateIndex: 4,
          update: [9],
        }),
      );

      const [snapshot] = await knex('page_snapshots').where(
        'id',
        other.oldSnapshotId,
      );

      expect(Array.from(snapshot.encrypted_symmetric_key)).toEqual([1]);
    });

    it('creates the periodic snapshot the server asked for', async () => {
      const { pageId, pending, requestId } = await setup({ snapshot: true });
      const { receive } = connect(pageId, pending);

      await receive(
        response({ requestId, updateIndex: 4, update: [9], snapshot: true }),
      );

      const periodic = await knex('page_snapshots')
        .where({ page_id: pageId, type: 'periodic' })
        .select('author_id', 'encrypted_symmetric_key', 'encrypted_data');

      expect(periodic).toHaveLength(1);
      expect(periodic[0].author_id).toBe(userId);
      expect(Array.from(periodic[0].encrypted_symmetric_key)).toEqual([0x51]);
      expect(Array.from(periodic[0].encrypted_data)).toEqual([0x52]);
    });

    it('changes nothing when part of it fails: all or nothing', async () => {
      const { pageId, pending, requestId, oldSnapshotId } = await setup({
        rotation: true,
        snapshot: true,
      });
      const { receive } = connect(pageId, pending);

      // The snapshot is written after the key rotation, in the same
      // transaction. A trigger refuses this one snapshot, and only it.
      await knex.raw(`
        CREATE OR REPLACE FUNCTION test_refuse_snapshot() RETURNS trigger AS $$
        BEGIN
          IF NEW.encrypted_data = '\\xdead'::bytea THEN
            RAISE EXCEPTION 'refused for the test';
          END IF;
          RETURN NEW;
        END $$ LANGUAGE plpgsql`);
      await knex.raw(`
        CREATE TRIGGER test_refuse_snapshot BEFORE INSERT ON page_snapshots
        FOR EACH ROW EXECUTE FUNCTION test_refuse_snapshot()`);

      try {
        const message = response({
          requestId,
          rotate: { snapshotKeys: [[oldSnapshotId, 0x77]] },
          updateIndex: 4,
          update: [9],
          snapshot: true,
          snapshotData: [0xde, 0xad],
        });

        await receive(message);
      } finally {
        await knex.raw('DROP TRIGGER test_refuse_snapshot ON page_snapshots');
        await knex.raw('DROP FUNCTION test_refuse_snapshot()');
      }

      // The trigger must have been what stopped it
      const refused = await knex('page_snapshots').where({
        page_id: pageId,
        type: 'periodic',
      });

      expect(refused).toHaveLength(0);

      const [page] = await knex('pages').where('id', pageId);

      expect(Array.from(page.encrypted_symmetric_keyring)).toEqual([3]);
      expect(Array.from(page.encrypted_relative_title)).toEqual([1]);

      const [snapshot] = await knex('page_snapshots').where(
        'id',
        oldSnapshotId,
      );

      expect(Array.from(snapshot.encrypted_symmetric_key)).toEqual([1]);
      expect(await updatesOf(pageId)).toHaveLength(4);
    });
  });

  describe('a single update, end to end', () => {
    it('is stored, acknowledged, and the 100th asks the client to merge', async () => {
      const pageId = await createPage();

      await knex('group_members')
        .insert({
          user_id: userId,
          group_id: groupId,
          role: 'member',
          encrypted_internal_keyring: Buffer.alloc(1),
        })
        .onConflict(['user_id', 'group_id'])
        .ignore();

      await knex('users').where('id', userId).update({ plan: 'pro' });

      const pending = new Map<string, MergeRequest>();
      const { receive, socket } = connect(pageId, pending);

      for (let i = 1; i <= 100; i++) {
        await receive(bytes(0, 1, i, 1, i % 256));
      }

      expect((await updatesOf(pageId)).length).toBe(100);

      // Every update was acknowledged with its own id ...
      const acks = socket.send.mock.calls
        .map(([m]: [Uint8Array]) => Array.from(m))
        .filter((m: number[]) => m[0] === 0 && m[1] === 2);

      expect(acks.length).toBe(100);

      // ... and the 100th was followed by the request to merge (type 0)
      const last = Array.from(socket.send.mock.calls.at(-1)![0] as Uint8Array);

      expect(last.slice(0, 2)).toEqual([0, 0]);
    });
  });

  describe('asking for the stored updates back merged', () => {
    /** A page with `count` updates, ending at `last`, with nothing else due */
    async function createLog(count: number, last = count) {
      const pageId = await createPage();

      await knex('pages')
        .where('id', pageId)
        .update({
          next_key_rotation_date: new Date(Date.now() + 86400_000),
          next_snapshot_date: new Date(Date.now() + 86400_000),
        });
      await knex('page_updates').insert(
        Array.from({ length: count }, (_, i) => ({
          page_id: pageId,
          index: last - i,
          encrypted_data: Buffer.from([1]),
        })),
      );

      return pageId;
    }

    async function join(pageId: string, role: string) {
      await knex('group_members')
        .insert({
          user_id: userId,
          group_id: groupId,
          role,
          encrypted_internal_keyring: Buffer.alloc(1),
        })
        .onConflict(['user_id', 'group_id'])
        .merge(['role']);
      await knex('users').where('id', userId).update({ plan: 'pro' });

      const pending = new Map<string, MergeRequest>();
      const room = connect(pageId, pending);

      await room.connection.setup();

      return { ...room, pending };
    }

    /** The messages that carry the stored updates */
    const logsSent = (send: any) =>
      send.mock.calls
        .map(([message]: [Uint8Array]) => message)
        .filter((m: Uint8Array) => m[0] === 0 && m[1] === 0)
        .map(decodeServerMessage);

    it.each([
      ['asks once they have piled up', 100, 1],
      ['does not ask before that', 99, 0],
    ])('%s', async (_title, count, requests) => {
      const { socket, pending } = await join(await createLog(count), 'member');

      expect(pending.size).toBe(requests);

      const [{ doc }] = logsSent(socket.send);

      expect(doc.requestId != null).toBe(requests === 1);
      expect(doc.rotation).toBeUndefined();
      expect(doc.createSnapshot).toBe(false);
    });

    it('asks nobody whose answer would not be stored', async () => {
      const pageId = await createLog(100);

      await knex('pages')
        .where('id', pageId)
        .update({ next_key_rotation_date: new Date(0) });

      const { pending } = await join(pageId, 'viewer');

      expect(pending.size).toBe(0);
      // The rotation is still due for whoever can do it
      expect(
        (await knex('pages').where('id', pageId).first())
          .next_key_rotation_date,
      ).toEqual(new Date(0));
    });

    it('only holds a rotation and a snapshot back until they are stored', async () => {
      const pageId = await createLog(100);
      const page = () => knex('pages').where('id', pageId).first();
      const minutesAway = (date: Date) =>
        (date.getTime() - Date.now()) / 60_000;

      await knex('pages')
        .where('id', pageId)
        .update({
          next_key_rotation_date: new Date(0),
          next_snapshot_date: new Date(0),
          next_snapshot_update_index: 1,
        });

      const { receive, pending, socket } = await join(pageId, 'member');
      const [requestId] = pending.keys();

      // Asked, and nothing stored yet: asked again soon if no answer comes
      let row = await page();

      expect(minutesAway(row.next_key_rotation_date)).toBeLessThanOrEqual(5);
      expect(minutesAway(row.next_snapshot_date)).toBeLessThanOrEqual(5);
      expect(row.next_snapshot_update_index).toBe('1');

      await receive(
        response({
          requestId: logsSent(socket.send)[0].doc.requestId,
          rotate: { snapshotKeys: [] },
          updateIndex: 100,
          update: [9],
          snapshot: true,
        }),
      );

      expect(pending.has(requestId)).toBe(false);

      row = await page();

      expect(minutesAway(row.next_key_rotation_date)).toBeGreaterThan(
        6 * 24 * 60,
      );
      expect(minutesAway(row.next_snapshot_date)).toBeGreaterThan(10);
      expect(row.next_snapshot_update_index).toBe('300');
    });

    it('sends a long editing session the log again only to ask', async () => {
      const pageId = await createLog(10, 199);
      const { socket, receive } = await join(pageId, 'member');

      // The update that gets index 200
      await receive(bytes(0, 1, 1, 1, 1));

      expect((await updatesOf(pageId)).at(-1)[0]).toBe(200);
      expect(logsSent(socket.send)).toHaveLength(1);
    });
  });

  describe('a log too large for one message', () => {
    // Two of them don't fit in one part
    const LARGE = 3 * 1024 * 1024;

    async function createLargeLog(count: number, size = LARGE) {
      const pageId = await createPage();

      await knex('pages')
        .where('id', pageId)
        .update({
          next_key_rotation_date: new Date(Date.now() + 86400_000),
          next_snapshot_date: new Date(Date.now() + 86400_000),
        });

      for (let index = 1; index <= count; index++) {
        await knex('page_updates').insert({
          page_id: pageId,
          index,
          encrypted_data: Buffer.alloc(size, index),
        });
      }

      return pageId;
    }

    async function join(pageId: string, takesParts: boolean) {
      await knex('group_members')
        .insert({
          user_id: userId,
          group_id: groupId,
          role: 'member',
          encrypted_internal_keyring: Buffer.alloc(1),
        })
        .onConflict(['user_id', 'group_id'])
        .merge(['role']);
      await knex('users').where('id', userId).update({ plan: 'pro' });

      const pending = new Map<string, MergeRequest>();
      const room = connect(pageId, pending, takesParts);

      await room.connection.setup().catch(() => undefined);

      /** The messages that carry stored updates, decoded */
      const logs = () =>
        room.socket.send.mock.calls
          .map(([message]: [Uint8Array]) => message)
          .filter((m: Uint8Array) => m[0] === 0 && (m[1] === 0 || m[1] === 3))
          .map((m: Uint8Array) => (decodeServerMessage(m) as any).doc);

      const next = (afterIndex: number) =>
        room.receive(bytes(0, 2, afterIndex));

      return { ...room, pending, logs, next };
    }

    /** The first byte of each update, which is its index */
    const indexes = (message: { updates: Uint8Array[] }) =>
      message.updates.map((update) => update[0]);

    it('comes in parts, each when it is asked for, and ends by asking', async () => {
      const pageId = await createLargeLog(3);
      const { logs, next, pending } = await join(pageId, true);

      expect(logs()).toHaveLength(1);
      expect(indexes(logs()[0])).toEqual([1]);
      expect(pending.size).toBe(0);

      await next(1);
      await next(2);

      expect(logs().map(indexes)).toEqual([[1], [2], [3]]);
      expect(logs().map((log: any) => log.type)).toEqual([3, 3, 0]);

      // Over the size that is worth merging
      expect([...pending.values()]).toMatchObject([
        { updateIndex: 3, pageKeyring: Buffer.from([3]) },
      ]);
    });

    it.each([true, false])(
      'sends the document a page move stores, at index 0 (parts: %s)',
      async (takesParts) => {
        const pageId = await createLargeLog(0);
        await knex('page_updates').insert({
          page_id: pageId,
          index: 0,
          encrypted_data: Buffer.from([7]),
        });

        const { logs } = await join(pageId, takesParts);

        expect(logs().map(indexes)).toEqual([[7]]);
        expect(logs()[0].updateIndex).toBe(0);
      },
    );

    it('says an empty log ends at 0', async () => {
      const { logs } = await join(await createLargeLog(0), true);

      expect(logs()).toMatchObject([{ updates: [], updateIndex: 0 }]);
    });

    it('sends nothing twice, and nothing that was not reached', async () => {
      const { logs, next } = await join(await createLargeLog(3), true);

      await next(2);
      await Promise.all([next(1), next(1)]);
      await next(1);

      expect(logs().map(indexes)).toEqual([[1], [2]]);
    });

    it('picks up a merge made while it was being sent', async () => {
      const pageId = await createLargeLog(3);
      const { logs, next } = await join(pageId, true);

      // Another browser merges everything into the index of the last
      await knex('page_updates').where('page_id', pageId).delete();
      await knex('page_updates').insert({
        page_id: pageId,
        index: 3,
        encrypted_data: Buffer.from([9]),
      });

      await next(1);

      expect(logs().map(indexes)).toEqual([[1], [9]]);
    });

    it('asks for a merge that is refused if the page key changed on the way', async () => {
      const pageId = await createLargeLog(2);
      const { logs, next, receive } = await join(pageId, true);

      await knex('pages')
        .where('id', pageId)
        .update({ encrypted_symmetric_keyring: Buffer.from([4]) });
      await next(1);

      await receive(
        response({
          requestId: logs()[1].requestId,
          updateIndex: 2,
          update: [9],
        }),
      );

      expect((await updatesOf(pageId)).map(([index]: any) => index)).toEqual([
        1, 2,
      ]);
    });

    it('is sent whole to a browser that takes no parts, while that is safe', async () => {
      const { logs } = await join(await createLargeLog(3), false);

      expect(logs().map(indexes)).toEqual([[1, 2, 3]]);
    });

    it('is refused to such a browser beyond that', async () => {
      const { logs, socket } = await join(await createLargeLog(11), false);

      expect(logs()).toEqual([]);
      expect(socket.close).toHaveBeenCalled();
    });
  });

  it('reads everything that decides access in one go', async () => {
    const { getPageAccess } = await import('../src/data');

    // A group of its own, which the user is not yet a member of
    const pageId = newId();
    const otherGroupId = newId();

    await knex('groups').insert({
      id: otherGroupId,
      main_page_id: pageId,
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
    });

    const { plan } = await knex('users').where('id', userId).first('plan');

    await knex('pages').insert({
      id: pageId,
      group_id: otherGroupId,
      encrypted_symmetric_keyring: Buffer.alloc(1),
      encrypted_relative_title: Buffer.alloc(1),
      encrypted_absolute_title: Buffer.alloc(1),
    });

    // Not a member yet
    expect(await withKnex(() => getPageAccess(pageId, sessionId))).toEqual({
      userId,
      sessionInvalidated: false,
      userPlan: plan,
      pageGroupId: otherGroupId,
      pageIsFree: false,
      groupIsPublic: false,
      role: undefined,
    });

    await knex('group_members').insert({
      user_id: userId,
      group_id: otherGroupId,
      role: 'member',
      encrypted_internal_keyring: Buffer.alloc(1),
    });

    expect((await withKnex(() => getPageAccess(pageId, sessionId))).role).toBe(
      'member',
    );

    // A session that does not exist is not valid, and gives no user
    expect(await withKnex(() => getPageAccess(pageId, newId()))).toMatchObject({
      userId: undefined,
      sessionInvalidated: true,
      role: undefined,
    });

    // Nor is there a session for a visitor, or a page that does not exist
    expect(
      await withKnex(() => getPageAccess(newId(), undefined)),
    ).toMatchObject({ userId: undefined, pageGroupId: undefined });
  });
});
