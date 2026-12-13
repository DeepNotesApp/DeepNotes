import type { dataHashes } from '@deeplib/data';
import { userHasPermission } from '@deeplib/data';
import type { DataAbstraction } from '@stdlib/data';
import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    initialPageId: z.string().refine(isNanoID),
  }),
);

export const getCurrentPathProcedure = once(() =>
  baseProcedure.query(getCurrentPath),
);

export async function getCurrentPath({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  // Check if page exists

  if (
    !(await ctx.dataAbstraction.hget('page', input.initialPageId, 'exists'))
  ) {
    throw new TRPCError({
      message: 'This page does not exist.',
      code: 'NOT_FOUND',
    });
  }

  // Get personal group ID

  const personalGroupId = await ctx.dataAbstraction.hget(
    'user',
    ctx.userId,
    'personal-group-id',
  );

  // Get main page ID of personal group

  const mainPageId = await ctx.dataAbstraction.hget(
    'group',
    personalGroupId,
    'main-page-id',
  );

  const getPath = (pageId: string) =>
    _getPathPageIds({
      userId: ctx.userId,
      initialPageId: pageId,
      mainPageId,
      dataAbstraction: ctx.dataAbstraction,
    });

  const path = await getPath(input.initialPageId);

  if (path != null) {
    return path;
  }

  // Nothing is remembered above this page (or the parents go in a circle): it
  // is put under the page the user was on last

  const startingPageId = await ctx.dataAbstraction.hget(
    'user',
    ctx.userId,
    'starting-page-id',
  );

  const startingPath =
    startingPageId === input.initialPageId
      ? undefined
      : await getPath(startingPageId);

  // Under the main page if that one leads nowhere, or passes through this page
  const parentPath =
    startingPath != null && !startingPath.includes(input.initialPageId)
      ? startingPath
      : [mainPageId];

  // Nothing is remembered about a page the user cannot open
  const groupId = await ctx.dataAbstraction.hget(
    'page',
    input.initialPageId,
    'group-id',
  );

  if (
    await userHasPermission(
      ctx.dataAbstraction,
      ctx.userId,
      groupId,
      'viewGroupPages',
    )
  ) {
    // Not `patch`: someone else's page has no row for this user yet
    await ctx.dataAbstraction.hmset(
      'user-page',
      `${ctx.userId}:${input.initialPageId}`,
      { 'last-parent-id': parentPath[parentPath.length - 1] },
    );
  }

  return [...parentPath, input.initialPageId];
}

async function _getPathPageIds(input: {
  userId: string;
  initialPageId: string;
  mainPageId: string;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
}): Promise<string[] | undefined> {
  const pathPageIds: string[] = [];

  const visitedPageIds = new Set();

  let pathPageId: string | null = input.initialPageId;

  while (pathPageId != null) {
    if (visitedPageIds.has(pathPageId)) {
      return;
    }

    visitedPageIds.add(pathPageId);

    pathPageIds.unshift(pathPageId);

    if (pathPageId === input.mainPageId) {
      return pathPageIds;
    }

    const lastParentId: string | null = await input.dataAbstraction.hget(
      'user-page',
      `${input.userId}:${pathPageId}`,
      'last-parent-id',
    );

    pathPageId = lastParentId ?? null;
  }
}
