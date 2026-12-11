import type { dataHashes } from '@deeplib/data';
import { userHasPermission } from '@deeplib/data';
import { GroupMemberModel, PageModel } from '@deeplib/db';
import type { DataAbstraction } from '@stdlib/data';
import { isNanoID, mainLogger } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { bumpRecentItem } from 'src/utils';
import { addPageBacklink } from 'src/utils/pages';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    pageId: z.string().refine(isNanoID),

    parentPageId: z.string().refine(isNanoID).optional(),
  }),
);

export const bumpProcedure = once(() => baseProcedure.mutation(bump));

export async function bump({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  const groupId = await ctx.dataAbstraction.hget(
    'page',
    input.pageId,
    'group-id',
  );

  // Nothing is remembered about a page the user cannot open (or that is gone)
  if (
    !(await userHasPermission(
      ctx.dataAbstraction,
      ctx.userId,
      groupId,
      'viewGroupPages',
    ))
  ) {
    return;
  }

  await Promise.all([
    _updateStartingPageId({
      userId: ctx.userId,
      pageId: input.pageId,
      dataAbstraction: ctx.dataAbstraction,
    }),
    _updateLastParentId({
      userId: ctx.userId,
      pageId: input.pageId,
      parentPageId: input.parentPageId,
      dataAbstraction: ctx.dataAbstraction,
    }),

    _updateRecentPageIds({
      userId: ctx.userId,
      pageId: input.pageId,
      dataAbstraction: ctx.dataAbstraction,
    }),
    _updateRecentGroupIds({
      userId: ctx.userId,
      groupId,
      dataAbstraction: ctx.dataAbstraction,
    }),

    _updatePageBacklink({
      userId: ctx.userId,
      groupId,
      pageId: input.pageId,
      parentPageId: input.parentPageId,
      dataAbstraction: ctx.dataAbstraction,
    }),

    _updatePageLastActivityDate({
      pageId: input.pageId,
    }),
    _updateGroupLastActivityDate({
      userId: ctx.userId,
      groupId,
    }),
  ]);
}

async function _updateStartingPageId(input: {
  userId: string;
  pageId: string;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
}) {
  await input.dataAbstraction.patch('user', input.userId, {
    starting_page_id: input.pageId,
  });
}
async function _updateLastParentId(input: {
  userId: string;
  pageId: string;
  parentPageId?: string;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
}) {
  if (input.parentPageId == null) {
    return;
  }

  // Check for loop in parent chain

  const visitedPageIds = new Set<string>([input.pageId]);

  let loopCheckPageId: string | undefined = input.parentPageId;
  let rootPageId: string | undefined;

  while (loopCheckPageId != null) {
    if (visitedPageIds.has(loopCheckPageId)) {
      mainLogger.sub('api/pages/bump').info('Loop detected in parent chain');
      return;
    }

    visitedPageIds.add(loopCheckPageId);

    rootPageId = loopCheckPageId;

    loopCheckPageId =
      (await input.dataAbstraction.hget(
        'user-page',
        `${input.userId}:${loopCheckPageId}`,
        'last-parent-id',
      )) ?? undefined;
  }

  mainLogger.sub('api/pages/bump').info('No loop detected in parent chain');

  // Check that root page is personal group's main page

  const personalGroupId = await input.dataAbstraction.hget(
    'user',
    input.userId,
    'personal-group-id',
  );

  const mainPageId = await input.dataAbstraction.hget(
    'group',
    personalGroupId,
    'main-page-id',
  );

  if (rootPageId !== mainPageId) {
    throw new TRPCError({
      message: 'Invalid parent page.',
      code: 'BAD_REQUEST',
    });
  }

  // Update last_parent_id

  // Not `patch`: someone else's page has no row for this user yet
  await input.dataAbstraction.hmset(
    'user-page',
    `${input.userId}:${input.pageId}`,
    { 'last-parent-id': input.parentPageId },
  );
}

async function _updateRecentPageIds(input: {
  userId: string;
  pageId: string;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
}) {
  await bumpRecentItem({
    userId: input.userId,
    itemType: 'page',
    itemId: input.pageId,
    dataAbstraction: input.dataAbstraction,
  });
}
async function _updateRecentGroupIds(input: {
  userId: string;
  groupId: string;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
}) {
  if (input.groupId != null) {
    await bumpRecentItem({
      userId: input.userId,
      itemType: 'group',
      itemId: input.groupId,
      dataAbstraction: input.dataAbstraction,
    });
  }
}

/** The same rule as `backlinks.create`: both pages must be editable */
async function _updatePageBacklink(input: {
  userId: string;
  groupId: string;
  pageId: string;
  parentPageId?: string;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
}) {
  if (input.parentPageId == null) {
    return;
  }

  try {
    const parentGroupId = await input.dataAbstraction.hget(
      'page',
      input.parentPageId,
      'group-id',
    );

    const editable = await Promise.all(
      [input.groupId, parentGroupId].map((groupId) =>
        userHasPermission(
          input.dataAbstraction,
          input.userId,
          groupId,
          'editGroupPages',
        ),
      ),
    );

    if (editable.every(Boolean)) {
      await addPageBacklink({
        targetPageId: input.pageId,
        sourcePageId: input.parentPageId,
        dataAbstraction: input.dataAbstraction,
      });
    }
  } catch (error) {
    // The page was opened all the same: a missing link is not worth failing for
    mainLogger.sub('api/pages/bump').error('Backlink failed: %o', error);
  }
}

async function _updatePageLastActivityDate(input: { pageId: string }) {
  try {
    await PageModel.query().findById(input.pageId).patch({
      last_activity_date: new Date(),
    });
  } catch (error) {
    // Only orders the group's page list
    mainLogger.sub('api/pages/bump').error('Page activity failed: %o', error);
  }
}
async function _updateGroupLastActivityDate(input: {
  userId: string;
  groupId: string;
}) {
  if (input.groupId != null) {
    try {
      await GroupMemberModel.query()
        .findById([input.groupId, input.userId])
        .patch({
          last_activity_date: new Date(),
        });
    } catch (error) {
      // Only orders the user's group list
      mainLogger
        .sub('api/pages/bump')
        .error('Group activity failed: %o', error);
    }
  }
}
