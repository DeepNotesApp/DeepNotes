import { addMonths, isNanoID } from '@stdlib/misc';
import { checkRedlockSignalAborted } from '@stdlib/redlock';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { z } from 'zod';

import { assertNotMainPage, usingPageLocks } from '../page-locks';

const baseProcedure = authProcedure.input(
  z.object({
    pageId: z.string().refine(isNanoID),
  }),
);

export const deleteProcedure = once(() => baseProcedure.mutation(delete_));

export async function delete_({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await usingPageLocks(ctx, input.pageId, async (groupId, signals) => {
    return await ctx.dataAbstraction.transaction(async (dtrx) => {
      // Check permissions

      await ctx.assertSufficientGroupPermissions({
        userId: ctx.userId,
        groupId: groupId,
        permission: 'editGroupPages',
      });

      // Check if page is deleted

      if (
        (await ctx.dataAbstraction.hget(
          'page',
          input.pageId,
          'permanent-deletion-date',
        )) != null
      ) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Page is already deleted.',
        });
      }

      await assertNotMainPage(ctx, groupId, input.pageId);

      // Delete page

      await ctx.dataAbstraction.patch(
        'page',
        input.pageId,
        { permanent_deletion_date: addMonths(new Date(), 1) },
        { dtrx },
      );

      checkRedlockSignalAborted(signals);
    });
  });
}
