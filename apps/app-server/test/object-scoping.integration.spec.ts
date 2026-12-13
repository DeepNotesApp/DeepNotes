// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// Multi-step endpoints write rows named by what the browser sends in a later
// step: those must be the rows of what the first step checked.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createGroup,
  createPage,
  createSnapshot,
  createUser,
  stubSecrets,
} from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

if (enabled) {
  stubSecrets();
}

const bytes = (text: string) => Buffer.from(text);

describe.skipIf(!enabled)('writes named by the browser', () => {
  let knex: any;
  let dataAbstraction: any;
  let rotateKeys: typeof import('../src/websocket/groups/rotate-keys');
  let move: typeof import('../src/websocket/pages/move');
  let removeUser: typeof import('../src/websocket/groups/remove-user');

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    rotateKeys = await import('../src/websocket/groups/rotate-keys');
    move = await import('../src/websocket/pages/move');
    removeUser = await import('../src/websocket/groups/remove-user');
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  const context = (userId: string) =>
    ({
      userId,
      dataAbstraction,
      assertUserSubscribed: async () => {},
      assertSufficientGroupPermissions: async () => {},
    }) as any;

  const pageRow = (id: string) => knex('pages').where('id', id).first();
  const snapshotRow = (id: string) =>
    knex('page_snapshots').where('id', id).first();

  describe('group key rotation', () => {
    const rotation = (userId: string, pageIds: string[]) => ({
      groupEncryptedName: bytes('name'),
      groupEncryptedContentKeyring: bytes('content'),
      groupPublicKeyring: bytes('public'),
      groupEncryptedPrivateKeyring: bytes('private'),
      groupMembers: {
        [userId]: {
          // The group is private: each member has the access keyring
          encryptedAccessKeyring: bytes('access'),
          encryptedInternalKeyring: bytes('internal'),
          encryptedName: null,
        },
      },
      groupJoinInvitations: {},
      groupJoinRequests: {},
      groupPages: Object.fromEntries(
        pageIds.map((id) => [id, { encryptedSymmetricKeyring: bytes('new') }]),
      ),
    });

    async function rotate(userId: string, groupId: string, input: unknown) {
      const ctx = context(userId);
      const state = { groupId };

      await rotateKeys.rotateKeysStep1({
        ctx,
        state,
        input: { groupId },
      } as any);

      return await rotateKeys.rotateKeysStep2({ ctx, state, input } as any);
    }

    it('rewrites the keys of the whole group', async () => {
      const user = await createUser(knex);

      await rotate(user.id, user.groupId, rotation(user.id, [user.pageId]));

      expect((await pageRow(user.pageId)).encrypted_symmetric_keyring).toEqual(
        bytes('new'),
      );
    });

    it.each([
      ['a page of another group', (own: string, other: string) => [own, other]],
      ['only a page of another group', (_: string, other: string) => [other]],
      ['without one of its pages', () => []],
    ])('writes nothing when it names %s', async (_title, pages) => {
      const [user, other] = [await createUser(knex), await createUser(knex)];

      await expect(
        rotate(
          user.id,
          user.groupId,
          rotation(user.id, pages(user.pageId, other.pageId)),
        ),
      ).rejects.toMatchObject({ code: 'CONFLICT' });

      for (const id of [user.pageId, other.pageId]) {
        expect((await pageRow(id)).encrypted_symmetric_keyring).toEqual(
          Buffer.from([1]),
        );
      }
    });

    it.each([
      ['makes a private group public', { groupAccessKeyring: bytes('open') }],
      [
        'leaves a member without the key of a private group',
        {
          groupMembers: (userId: string) => ({
            [userId]: {
              encryptedInternalKeyring: bytes('internal'),
              encryptedName: null,
            },
          }),
        },
      ],
    ])('writes nothing when it %s', async (_title, changes) => {
      const user = await createUser(knex);
      const input = rotation(user.id, [user.pageId]);

      await expect(
        rotate(user.id, user.groupId, {
          ...input,
          ...changes,
          ...('groupMembers' in changes && {
            groupMembers: changes.groupMembers(user.id),
          }),
        }),
      ).rejects.toMatchObject({ code: 'BAD_REQUEST' });

      expect((await pageRow(user.pageId)).encrypted_symmetric_keyring).toEqual(
        Buffer.from([1]),
      );
    });

    it('writes nothing when it names a stranger as a member', async () => {
      const [user, other] = [await createUser(knex), await createUser(knex)];

      await expect(
        rotate(user.id, user.groupId, rotation(other.id, [user.pageId])),
      ).rejects.toMatchObject({ code: 'CONFLICT' });
    });
  });

  describe('page move', () => {
    async function setup() {
      const user = await createUser(knex);
      const destination = await createGroup(knex, [[user.id, 'owner']]);
      const pageId = await createPage(knex, user.groupId);
      const snapshotId = await createSnapshot(knex, pageId);

      const ctx = context(user.id);
      const state = {
        pageId,
        sourceGroupId: user.groupId,
        destGroupId: destination,
        setAsMainPage: false,
        lastUpdateIndex: 1,
      };
      await knex('page_updates').insert({
        page_id: pageId,
        index: 1,
        encrypted_data: bytes('old'),
      });
      const step2 = (snapshotIds: string[]) =>
        move.moveStep2({
          ctx,
          state,
          input: {
            pageEncryptedSymmetricKeyring: bytes('moved'),
            pageEncryptedRelativeTitle: bytes('moved'),
            pageEncryptedAbsoluteTitle: bytes('moved'),
            pageEncryptedUpdate: bytes('moved'),
            pageEncryptedSnapshots: Object.fromEntries(
              snapshotIds.map((id) => [
                id,
                {
                  encryptedSymmetricKey: bytes('moved'),
                  encryptedData: bytes('moved'),
                },
              ]),
            ),
          },
        } as any);

      return { pageId, snapshotId, step2 };
    }

    it('re-encrypts the page and its snapshots', async () => {
      const { pageId, snapshotId, step2 } = await setup();

      await step2([snapshotId]);

      expect((await snapshotRow(snapshotId)).encrypted_data).toEqual(
        bytes('moved'),
      );
      expect((await pageRow(pageId)).encrypted_symmetric_keyring).toEqual(
        bytes('moved'),
      );
    });

    it('leaves the snapshots of other pages alone', async () => {
      const other = await createUser(knex);
      const { snapshotId, step2 } = await setup();

      await step2([snapshotId, other.snapshotId]);

      expect((await snapshotRow(other.snapshotId)).encrypted_data).toEqual(
        Buffer.from([1]),
      );
    });

    it('moves nothing when the page was edited since its content was read', async () => {
      const { pageId, snapshotId, step2 } = await setup();

      await knex('page_updates').insert({
        page_id: pageId,
        index: 2,
        encrypted_data: bytes('typed meanwhile'),
      });

      await expect(step2([snapshotId])).rejects.toMatchObject({
        code: 'CONFLICT',
      });

      expect(
        await knex('page_updates').where('page_id', pageId).orderBy('index'),
      ).toMatchObject([
        { encrypted_data: bytes('old') },
        { encrypted_data: bytes('typed meanwhile') },
      ]);
    });

    it('moves nothing when a snapshot would be left under the old key', async () => {
      const { pageId, step2 } = await setup();

      await expect(step2([])).rejects.toMatchObject({ code: 'CONFLICT' });

      expect((await pageRow(pageId)).encrypted_symmetric_keyring).toEqual(
        Buffer.from([1]),
      );
    });
  });

  describe('notifications of a group action', () => {
    async function removal() {
      const [owner, member, stranger] = [
        await createUser(knex),
        await createUser(knex),
        await createUser(knex),
      ];
      const groupId = await createGroup(knex, [
        [owner.id, 'owner'],
        [member.id, 'member'],
      ]);
      const ctx = context(owner.id);
      const state = {};

      const { notificationRecipients } = await removeUser.removeUserStep1({
        ctx,
        state,
        input: { groupId, patientId: member.id },
      } as any);

      const notify = (...recipients: string[]) =>
        removeUser.removeUserStep2({
          ctx,
          state,
          input: {
            notifications: [
              {
                recipients: Object.fromEntries(
                  recipients.map((id) => [
                    id,
                    { encryptedSymmetricKey: bytes('key') },
                  ]),
                ),
                encryptedContent: bytes('content'),
              },
            ],
          },
        } as any);

      const notified = async (userId: string) =>
        (await knex('users_notifications').where('user_id', userId)).length;

      return {
        owner,
        member,
        stranger,
        notificationRecipients,
        notify,
        notified,
      };
    }

    it('reach the members, whoever acted and the one removed', async () => {
      const { owner, member, notificationRecipients, notify, notified } =
        await removal();

      expect(Object.keys(notificationRecipients).sort()).toEqual(
        [owner.id, member.id].sort(),
      );

      await notify(owner.id, member.id);

      expect(await notified(member.id)).toBe(1);
    });

    it('cannot be sent to anyone else', async () => {
      const { owner, stranger, notify, notified } = await removal();

      await expect(notify(owner.id, stranger.id)).rejects.toMatchObject({
        code: 'BAD_REQUEST',
      });

      expect(await notified(stranger.id)).toBe(0);
      expect(await notified(owner.id)).toBe(0);
    });
  });
});
