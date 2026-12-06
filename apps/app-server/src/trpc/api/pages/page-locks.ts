import { TRPCError } from '@trpc/server';
import type { RedlockAbortSignal } from 'redlock';
import type { InferProcedureContext } from 'src/trpc/helpers';
import type { authProcedure } from 'src/trpc/helpers';

type Context = InferProcedureContext<typeof authProcedure>;

/**
 * Runs `action` with the locks every page-changing request takes: the user's,
 * the page's and then the lock of the group the page belongs to (read under
 * the first two, so it cannot change meanwhile).
 */
export async function usingPageLocks<T>(
  ctx: Pick<Context, 'userId' | 'usingLocks' | 'dataAbstraction'>,
  pageId: string,
  action: (groupId: string, signals: RedlockAbortSignal[]) => Promise<T>,
): Promise<T> {
  return await ctx.usingLocks(
    [[`user-lock:${ctx.userId}`], [`page-lock:${pageId}`]],
    async (outerSignals) => {
      const groupId = await ctx.dataAbstraction.hget(
        'page',
        pageId,
        'group-id',
      );

      return await ctx.usingLocks(
        [[`group-lock:${groupId}`]],
        async (signals) => await action(groupId, signals),
        outerSignals,
      );
    },
  );
}

/** A group's main page is what its members land on: it cannot be deleted. */
export async function assertNotMainPage(
  ctx: Pick<Context, 'dataAbstraction'>,
  groupId: string,
  pageId: string,
) {
  const mainPageId = await ctx.dataAbstraction.hget(
    'group',
    groupId,
    'main-page-id',
  );

  if (pageId === mainPageId) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message:
        "Cannot delete a group's main page, either replace the main page first or delete the whole group.",
    });
  }
}
