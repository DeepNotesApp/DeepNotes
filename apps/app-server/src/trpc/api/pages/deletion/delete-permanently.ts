import { addDays, isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { releaseFreePageSlot } from 'src/utils/free-pages';
import { z } from 'zod';

import { assertNotMainPage, usingPageLocks } from '../page-locks';

const baseProcedure = authProcedure.input(
  z.object({
    pageId: z.string().refine(isNanoID),
  }),
);

export const deletePermanentlyProcedure = once(() =>
  baseProcedure.mutation(deletePermanently),
);

export async function deletePermanently({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await usingPageLocks(ctx, input.pageId, async (groupId) => {
    return await ctx.dataAbstraction.transaction(async (dtrx) => {
      // Check permissions

      await ctx.assertSufficientGroupPermissions({
        userId: ctx.userId,
        groupId: groupId,
        permission: 'editGroupPages',
      });

      // Check if page is permanently deleted

      const permanentlyDeletionDate = await ctx.dataAbstraction.hget(
        'page',
        input.pageId,
        'permanent-deletion-date',
      );

      if (
        permanentlyDeletionDate != null &&
        permanentlyDeletionDate < new Date()
      ) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Page is already permanently deleted.',
        });
      }

      await assertNotMainPage(ctx, groupId, input.pageId);

      await releaseFreePageSlot({
        ctx,
        pageId: input.pageId,
        groupId,
        dtrx,
      });

      // Delete page permanently

      await ctx.dataAbstraction.patch(
        'page',
        input.pageId,
        { permanent_deletion_date: addDays(new Date(), -1) },
        { dtrx },
      );
    });
  });
}
