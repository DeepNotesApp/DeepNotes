// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// What can be deleted and brought back, and whose free page slot it frees.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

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

describe.skipIf(!enabled)('deleting groups and pages', () => {
  let knex: any;
  let dataAbstraction: any;
  let groups: {
    delete_: any;
    restore: any;
    deletePermanently: any;
  };
  let deletePagePermanently: any;

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();

    groups = {
      ...(await import('../src/trpc/api/groups/deletion/delete')),
      ...(await import('../src/trpc/api/groups/deletion/restore')),
      ...(await import('../src/trpc/api/groups/deletion/delete-permanently')),
    } as any;
    deletePagePermanently = (
      await import('../src/trpc/api/pages/deletion/delete-permanently')
    ).deletePermanently;
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  const context = (userId: string) =>
    ({
      userId,
      dataAbstraction,
      usingLocks: async (_: unknown, action: any) => await action([]),
      assertSufficientGroupPermissions: async () => {},
    }) as any;

  const group = (userId: string, groupId: string) => ({
    ctx: context(userId),
    input: { groupId },
  });

  const usedSlots = async (userId: string) =>
    (await knex('users').where('id', userId).first()).num_free_pages;

  it('does not bring a permanently deleted group back', async () => {
    const user = await createUser(knex);
    const groupId = await createGroup(knex, [[user.id, 'owner']]);

    await groups.delete_(group(user.id, groupId));
    await groups.restore(group(user.id, groupId));
    await groups.deletePermanently(group(user.id, groupId));

    await expect(groups.restore(group(user.id, groupId))).rejects.toThrow(
      'permanently deleted',
    );
  });

  it('does not delete a personal group', async () => {
    const user = await createUser(knex);

    for (const remove of [groups.delete_, groups.deletePermanently]) {
      await expect(remove(group(user.id, user.groupId))).rejects.toThrow(
        'personal group',
      );
    }
  });

  it("gives a free page's slot back to the owner of the personal group", async () => {
    const [owner, other] = [await createUser(knex), await createUser(knex)];
    const pageId = await createPage(knex, owner.groupId, newId());

    await knex('pages').where('id', pageId).update({ free: true });
    await knex('users').where('id', owner.id).update({ num_free_pages: 2 });
    await knex('users').where('id', other.id).update({ num_free_pages: 2 });

    // Deleted by someone else with the right to
    await deletePagePermanently({ ctx: context(other.id), input: { pageId } });

    expect(await usedSlots(owner.id)).toBe(1);
    expect(await usedSlots(other.id)).toBe(2);
    expect((await knex('pages').where('id', pageId).first()).free).toBe(false);
  });
});
