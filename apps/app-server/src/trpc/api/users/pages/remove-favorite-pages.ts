import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { removeFromUserList } from 'src/utils/user-lists';
import { arrayOf } from 'src/utils/zod-collections';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    pageIds: arrayOf(z.string().refine(isNanoID)),
  }),
);

export const removeFavoritePagesProcedure = once(() =>
  baseProcedure.mutation(removeFavoritePage),
);

export async function removeFavoritePage({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  const removed = await removeFromUserList({
    userId: ctx.userId,
    list: 'favorite_page_ids',
    ids: input.pageIds,
    dataAbstraction: ctx.dataAbstraction,
  });

  if (!removed) {
    throw new TRPCError({
      message: 'Favorite page not found.',
      code: 'NOT_FOUND',
    });
  }
}
