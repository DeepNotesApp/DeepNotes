import { isNanoID } from '@stdlib/misc';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { prependToUserList } from 'src/utils/user-lists';
import { arrayOf } from 'src/utils/zod-collections';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    pageIds: arrayOf(z.string().refine(isNanoID)),
  }),
);

export const addFavoritePagesProcedure = once(() =>
  baseProcedure.mutation(addFavoritePages),
);

export async function addFavoritePages({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  await prependToUserList({
    userId: ctx.userId,
    list: 'favorite_page_ids',
    ids: input.pageIds,
    dataAbstraction: ctx.dataAbstraction,
  });
}
