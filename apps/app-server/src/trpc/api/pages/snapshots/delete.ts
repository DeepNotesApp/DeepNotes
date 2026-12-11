import { pageSnapshotQuery } from '@deeplib/data';
import type { PageSnapshotInfo } from '@deeplib/misc';
import { isNanoID } from '@stdlib/misc';
import { once, remove } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { z } from 'zod';

import { usingPageLocks } from '../page-locks';

const baseProcedure = authProcedure.input(
  z.object({
    pageId: z.string().refine(isNanoID),

    snapshotId: z.string().refine(isNanoID),
  }),
);

export const deleteProcedure = once(() => baseProcedure.mutation(delete_));

export async function delete_({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await usingPageLocks(ctx, input.pageId, async (groupId) => {
    return await ctx.dataAbstraction.transaction(async (dtrx) => {
      // Check if user has sufficient permissions

      await ctx.assertSufficientGroupPermissions({
        userId: ctx.userId,
        groupId: groupId,
        permission: 'editGroupPages',
      });

      // Load page snapshot infos

      const pageSnapshotInfos: PageSnapshotInfo[] =
        await ctx.dataAbstraction.hget('page-snapshots', input.pageId, 'infos');

      // Remove page snapshot

      await pageSnapshotQuery(
        input.pageId,
        input.snapshotId,
        dtrx.trx,
      ).delete();

      remove(
        pageSnapshotInfos,
        (pageSnapshotInfo) => pageSnapshotInfo.id === input.snapshotId,
      );

      // Update page snapshot infos

      await ctx.dataAbstraction.hmset(
        'page-snapshots',
        input.pageId,
        { infos: pageSnapshotInfos },
        { dtrx },
      );
    });
  });
}
