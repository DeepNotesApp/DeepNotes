import { insertPageSnapshot } from '@deeplib/data';
import { isNanoID } from '@stdlib/misc';
import { checkRedlockSignalAborted } from '@stdlib/redlock';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { z } from 'zod';

import { usingPageLocks } from '../page-locks';

const baseProcedure = authProcedure.input(
  z.object({
    pageId: z.string().refine(isNanoID),

    encryptedSymmetricKey: z.instanceof(Uint8Array),
    encryptedData: z.instanceof(Uint8Array),

    preRestore: z.boolean().optional(),
  }),
);

export const saveProcedure = once(() => baseProcedure.mutation(save));

export async function save({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await usingPageLocks(ctx, input.pageId, async (groupId, signals) => {
    return await ctx.dataAbstraction.transaction(async (dtrx) => {
      // Assert agent is subscribed

      await ctx.assertUserSubscribed({ userId: ctx.userId });

      // Check if user has sufficient permissions

      await ctx.assertSufficientGroupPermissions({
        userId: ctx.userId,
        groupId: groupId,
        permission: 'editGroupPages',
      });

      // Save snapshot

      await insertPageSnapshot({
        dataAbstraction: ctx.dataAbstraction,

        pageId: input.pageId,
        authorId: ctx.userId,

        encryptedSymmetricKey: input.encryptedSymmetricKey,
        encryptedData: input.encryptedData,

        type: input.preRestore ? 'pre-restore' : 'manual',

        dtrx,
      });

      checkRedlockSignalAborted(signals);
    });
  });
}
