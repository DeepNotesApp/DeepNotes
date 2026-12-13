import type { dataHashes } from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import type { DataAbstraction, DataTransaction } from '@stdlib/data';

/**
 * The lists of ids on a user's row. Each change is one statement: opening pages
 * changes them in parallel, and a read followed by a write would lose entries,
 * or bring removed ones back.
 */
export type UserList =
  | 'favorite_page_ids'
  | 'recent_group_ids'
  | 'recent_page_ids';

interface ListChange {
  userId: string;
  list: UserList;
  ids: string[];

  dataAbstraction: DataAbstraction<typeof dataHashes>;
  dtrx?: DataTransaction;
}

/** Puts the ids at the front, once each, and keeps at most `limit` of the list. */
export async function prependToUserList(
  input: ListChange & { limit?: number },
) {
  const knex = UserModel.knex();

  await _change(input, {
    value: knex.raw(
      `(ARRAY(
         SELECT id FROM unnest(?::char(21)[] || ??)
           WITH ORDINALITY AS entry(id, position)
         GROUP BY id ORDER BY min(position)
       ))[1:?]`,
      [input.ids, input.list, input.limit ?? 2 ** 31 - 1],
    ),
  });
}

/** Returns whether any of the ids was in the list. */
export async function removeFromUserList(input: ListChange) {
  const knex = UserModel.knex();

  return await _change(input, {
    value: knex.raw(
      `ARRAY(
         SELECT id FROM unnest(??) WITH ORDINALITY AS entry(id, position)
         WHERE id <> ALL(?::char(21)[]) ORDER BY position
       )`,
      [input.list, input.ids],
    ),
    onlyIfHolding: input.ids,
  });
}

async function _change(
  input: ListChange,
  change: { value: unknown; onlyIfHolding?: string[] },
) {
  let query = UserModel.query(input.dtrx?.trx)
    .where('id', input.userId)
    .patch({ [input.list]: change.value })
    .returning(input.list);

  if (change.onlyIfHolding != null) {
    query = query.whereRaw('?? && ?::char(21)[]', [
      input.list,
      change.onlyIfHolding,
    ]);
  }

  const [user] = (await query) as unknown as UserModel[];

  if (user == null) {
    return false;
  }

  // Written above: only tell whoever is listening
  await input.dataAbstraction.patch(
    'user',
    input.userId,
    { [input.list]: user[input.list] },
    { dtrx: input.dtrx, notifyOnly: true },
  );

  return true;
}
