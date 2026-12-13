import type { dataHashes } from '@deeplib/data';
import type { DataAbstraction, DataTransaction } from '@stdlib/data';

import { prependToUserList } from './user-lists';

export async function bumpRecentItem(input: {
  userId: string;

  itemType: 'group' | 'page';
  itemId: string;

  dataAbstraction: DataAbstraction<typeof dataHashes>;
  dtrx?: DataTransaction;
}) {
  await prependToUserList({
    userId: input.userId,
    list: `recent_${input.itemType}_ids`,
    ids: [input.itemId],
    limit: 50,
    dataAbstraction: input.dataAbstraction,
    dtrx: input.dtrx,
  });
}
