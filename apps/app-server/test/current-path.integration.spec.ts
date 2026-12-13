// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createPage, createUser, stubSecrets } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('the path to a page', () => {
  let knex: any;
  let dataAbstraction: any;
  let current: typeof import('../src/trpc/api/users/pages/get-current-path');

  beforeAll(async () => {
    stubSecrets();

    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    current = await import('../src/trpc/api/users/pages/get-current-path');
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  const pathTo = (userId: string, pageId: string) =>
    current.getCurrentPath({
      ctx: { userId, dataAbstraction },
      input: { initialPageId: pageId },
    } as any);

  const parent = async (userId: string, pageId: string) =>
    (await knex('users_pages').where({ user_id: userId, page_id: pageId }))[0]
      ?.last_parent_id;

  it('puts a page opened for the first time under the one the user was on', async () => {
    const user = await createUser(knex);
    const pageId = await createPage(knex, user.groupId);

    expect(await pathTo(user.id, pageId)).toEqual([user.pageId, pageId]);
    expect(await parent(user.id, pageId)).toBe(user.pageId);
    // And says the same from then on
    expect(await pathTo(user.id, pageId)).toEqual([user.pageId, pageId]);
  });

  it('answers for a page the user cannot open yet, and remembers nothing', async () => {
    const [user, owner] = [await createUser(knex), await createUser(knex)];

    expect(await pathTo(user.id, owner.pageId)).toEqual([
      user.pageId,
      owner.pageId,
    ]);
    expect(await parent(user.id, owner.pageId)).toBeUndefined();
  });

  it('breaks a circle through the page the user was on', async () => {
    const user = await createUser(knex);
    const [a, b] = [
      await createPage(knex, user.groupId),
      await createPage(knex, user.groupId),
    ];

    await dataAbstraction.hmset('user-page', `${user.id}:${a}`, {
      'last-parent-id': b,
    });
    await dataAbstraction.hmset('user-page', `${user.id}:${b}`, {
      'last-parent-id': a,
    });
    await knex('users').where('id', user.id).update({ starting_page_id: b });

    expect(await pathTo(user.id, a)).toEqual([user.pageId, a]);
  });
});
