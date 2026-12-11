import type { DataTransaction } from '@stdlib/data';
import type { Context } from 'src/trpc/build-context';

/**
 * A free page takes one of the slots of the user whose personal group it is
 * in. Give it back when the page is deleted for good or leaves that group, and
 * stop counting the page as free, so that it is given back once.
 */
export async function releaseFreePageSlot(input: {
  ctx: Pick<Context, 'dataAbstraction'>;
  pageId: string;
  /** The group the page is in */
  groupId: string;
  dtrx: DataTransaction;
}) {
  const { ctx, dtrx } = input;

  if (!(await ctx.dataAbstraction.hget('page', input.pageId, 'free'))) {
    return;
  }

  // Only a personal group has an owner
  const ownerId = await ctx.dataAbstraction.hget(
    'group',
    input.groupId,
    'user-id',
  );

  if (ownerId == null) {
    return;
  }

  const used = await ctx.dataAbstraction.hget(
    'user',
    ownerId,
    'num-free-pages',
  );

  await ctx.dataAbstraction.patch(
    'page',
    input.pageId,
    { free: false },
    { dtrx },
  );
  await ctx.dataAbstraction.patch(
    'user',
    ownerId,
    { num_free_pages: Math.max(0, used - 1) },
    { dtrx },
  );
}
