import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';

const baseProcedure = authProcedure;

export const clearFavoritePagesProcedure = once(() =>
  baseProcedure.mutation(clearFavoritePages),
);

export async function clearFavoritePages({
  ctx,
}: InferProcedureOpts<typeof baseProcedure>) {
  await ctx.dataAbstraction.patch('user', ctx.userId, {
    favorite_page_ids: [],
  });
}
