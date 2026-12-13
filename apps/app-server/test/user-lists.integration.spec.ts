// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { nanoid } from 'nanoid';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createUser } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('the lists on a user', () => {
  let knex: any;
  let dataAbstraction: any;
  let lists: typeof import('../src/utils/user-lists');

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    lists = await import('../src/utils/user-lists');
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  async function setup() {
    const { id: userId } = await createUser(knex);
    const change = (ids: string[]) => ({
      userId,
      list: 'recent_page_ids' as const,
      ids,
      dataAbstraction,
    });
    const stored = async () =>
      (await knex('users').where('id', userId).first('recent_page_ids'))
        .recent_page_ids as string[];

    await knex('users').where('id', userId).update({ recent_page_ids: [] });

    return { change, stored };
  }

  const ids = (count: number) => Array.from({ length: count }, () => nanoid());

  it('keeps every entry that is added at the same time', async () => {
    const { change, stored } = await setup();
    const added = ids(10);

    await Promise.all(
      added.map((id) => lists.prependToUserList(change([id]))),
    );

    expect((await stored()).sort()).toEqual([...added].sort());
  });

  it('moves a repeated entry to the front, and drops the oldest past the limit', async () => {
    const { change, stored } = await setup();
    const [a, b, c] = ids(3);

    for (const id of [a, b, a, c]) {
      await lists.prependToUserList({ ...change([id]), limit: 2 });
    }

    expect(await stored()).toEqual([c, a]);
  });

  it('removes what is there, and says when nothing was', async () => {
    const { change, stored } = await setup();
    const [a, b, c] = ids(3);

    await lists.prependToUserList(change([a, b, c]));

    expect(await lists.removeFromUserList(change([b, nanoid()]))).toBe(true);
    expect(await stored()).toEqual([a, c]);
    expect(await lists.removeFromUserList(change([b]))).toBe(false);
  });
});
