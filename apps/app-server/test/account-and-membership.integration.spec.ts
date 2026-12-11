// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  createGroup,
  createPage,
  createUser,
  newId,
  stubSecrets,
} from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

if (enabled) {
  stubSecrets();
}

describe.skipIf(!enabled)('accounts and memberships', () => {
  let knex: any;
  let dataAbstraction: any;
  let data: typeof import('@deeplib/data');
  let bump: typeof import('../src/trpc/api/pages/bump');

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    data = await import('@deeplib/data');
    bump = await import('../src/trpc/api/pages/bump');
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  /** A user whose stored address can be read, as deleting an account does */
  async function createDeletableUser() {
    const user = await createUser(knex);

    await knex('users')
      .where('id', user.id)
      .update({
        encrypted_email: Buffer.from(
          data.encryptUserEmail(`${user.id}@example.test`),
        ),
      });

    return user;
  }

  const userRow = (id: string) => knex('users').where('id', id).first();

  describe('deleting an account', () => {
    it.each(['admin', 'moderator', 'member', 'viewer'])(
      'is not held back by being %s of a group with one owner',
      async (role) => {
        const [owner, user] = [
          await createDeletableUser(),
          await createDeletableUser(),
        ];
        const groupId = await createGroup(knex, [
          [owner.id, 'owner'],
          [user.id, role],
        ]);

        await data.deleteUser(dataAbstraction, user.id);

        expect(await userRow(user.id)).toBeUndefined();
        expect(await knex('groups').where('id', groupId).first()).toBeDefined();
      },
    );

    it('is refused to the only owner of a group with others in it', async () => {
      const [user, member] = [
        await createDeletableUser(),
        await createDeletableUser(),
      ];

      await createGroup(knex, [
        [user.id, 'owner'],
        [member.id, 'member'],
      ]);

      await expect(
        data.deleteUser(dataAbstraction, user.id),
      ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
      expect(await userRow(user.id)).toBeDefined();
    });

    it('is allowed to one of two owners', async () => {
      const [user, other] = [
        await createDeletableUser(),
        await createDeletableUser(),
      ];

      await createGroup(knex, [
        [user.id, 'owner'],
        [other.id, 'owner'],
      ]);

      await data.deleteUser(dataAbstraction, user.id);

      expect(await userRow(user.id)).toBeUndefined();
    });
  });

  describe('the page someone came from', () => {
    const rowOf = (userId: string, pageId: string) =>
      knex('users_pages').where({ user_id: userId, page_id: pageId }).first();

    it('is remembered for a page they had never been on', async () => {
      const user = await createUser(knex);
      const pageId = await createPage(knex, user.groupId);

      await bump.bump({
        ctx: { userId: user.id, dataAbstraction } as any,
        input: { pageId, parentPageId: user.pageId },
      });

      expect((await rowOf(user.id, pageId))?.last_parent_id).toBe(user.pageId);
    });
  });

  it('does not announce a change to a row that is not there', async () => {
    const suffix = `${newId()}:${newId()}`;
    const listener = vi.fn();
    const subscription = dataAbstraction.addUpdateListener(
      'group-member',
      suffix,
      'role',
      listener,
    );
    await subscription.ready;

    await dataAbstraction.patch('group-member', suffix, { role: 'owner' });

    expect(listener).not.toHaveBeenCalled();

    subscription.remove();
  });
});
