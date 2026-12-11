import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    groupId: z.string().refine(isNanoID),
  }),
);

export const restoreProcedure = once(() => baseProcedure.mutation(restore));

export async function restore({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await ctx.usingLocks(
    [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
    async () => {
      return await ctx.dataAbstraction.transaction(async (dtrx) => {
        // Check permissions

        await ctx.assertSufficientGroupPermissions({
          userId: ctx.userId,
          groupId: input.groupId,
          permission: 'editGroupSettings',
        });

        // Check if group is deleted

        const permanentDeletionDate = await ctx.dataAbstraction.hget(
          'group',
          input.groupId,
          'permanent-deletion-date',
        );

        if (permanentDeletionDate == null) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Group is not deleted.',
          });
        }

        if (new Date() > permanentDeletionDate) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Cannot restore a permanently deleted group.',
          });
        }

        // Restore group

        await ctx.dataAbstraction.patch(
          'group',
          input.groupId,
          { permanent_deletion_date: null },
          { dtrx },
        );
      });
    },
  );
}
