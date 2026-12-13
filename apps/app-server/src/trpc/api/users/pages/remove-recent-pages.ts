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

export const removeRecentPagesProcedure = once(() =>
  baseProcedure.mutation(removeRecentPages),
);

export async function removeRecentPages({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  const removed = await removeFromUserList({
    userId: ctx.userId,
    list: 'recent_page_ids',
    ids: input.pageIds,
    dataAbstraction: ctx.dataAbstraction,
  });

  if (!removed) {
    throw new TRPCError({
      message: 'Recent page not found.',
      code: 'NOT_FOUND',
    });
  }
}
