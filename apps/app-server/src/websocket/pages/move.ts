import { getPageUpdates, hget, updatePageSnapshots } from '@deeplib/data';
import { PageSnapshotModel, PageUpdateModel } from '@deeplib/db';
import {
  allAsyncProps,
  isNanoID,
  objEntries,
  objFromEntries,
} from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { has } from 'lodash';
import { bumpRecentItem } from 'src/utils';
import { releaseFreePageSlot } from 'src/utils/free-pages';
import { createGroup, groupCreationSchema } from 'src/utils/groups';
import { pageKeyRotationSchema } from 'src/utils/pages';
import type { StepOpts, WebsocketRoutes } from 'src/utils/websocket-endpoints';
import {
  createWebsocketEndpoint,
  defineStep,
} from 'src/utils/websocket-endpoints';
import { z } from 'zod';

export const moveStep1Input = z.object({
  pageId: z.string().refine(isNanoID),

  destGroupId: z.string().refine(isNanoID),
  setAsMainPage: z.boolean(),

  groupCreation: groupCreationSchema().optional(),
});

export const moveStep2Input = pageKeyRotationSchema();

interface State {
  pageId: string;

  sourceGroupId: string;
  destGroupId: string;
  setAsMainPage: boolean;

  /** Index of the last stored update given to the browser; -1 when none */
  lastUpdateIndex?: number;
}

export function registerPagesMove(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof moveStep1Input>, State>({
    routes,
    url: '/trpc/pages.move',

    async lockCommunication({ ctx, input, communicate }) {
      return await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `page-lock:${input.pageId}`],
        async (signals) => {
          // Get source group ID

          const sourceGroupId = await ctx.dataAbstraction.hget(
            'page',
            input.pageId,
            'group-id',
          );

          if (sourceGroupId === input.destGroupId && !input.setAsMainPage) {
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: 'No changes were requested on page move.',
            });
          }

          const state: State = {
            pageId: input.pageId,
            sourceGroupId,
            destGroupId: input.destGroupId,
            setAsMainPage: input.setAsMainPage,
          };

          return await ctx.usingLocks(
            [`group-lock:${sourceGroupId}`, `group-lock:${input.destGroupId}`],

            (groupSignals) => communicate(state, groupSignals),

            signals,
          );
        },
      );
    },

    steps: [
      defineStep(moveStep1Input, moveStep1),
      defineStep(moveStep2Input, moveStep2),
    ],
  });
}

export async function moveStep1({
  ctx,
  input,
  state,
}: StepOpts<typeof moveStep1Input, State>) {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Assert user is subscribed

    await ctx.assertUserSubscribed({ userId: ctx.userId });

    // Check sufficient permissions

    await ctx.assertSufficientGroupPermissions({
      userId: ctx.userId,
      groupId: state.sourceGroupId,
      permission: 'editGroupSettings',
    });

    if (input.groupCreation == null) {
      await ctx.assertSufficientGroupPermissions({
        userId: ctx.userId,
        groupId: input.destGroupId,
        permission: 'editGroupPages',
      });
    }

    // Check if page is main page of source group

    if (
      input.pageId ===
      (await ctx.dataAbstraction.hget(
        'group',
        state.sourceGroupId,
        'main-page-id',
      ))
    ) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message:
          'Cannot move main page of a group. Please set another page as main page first.',
      });
    }

    // Create group if requested

    if (input.groupCreation != null) {
      await createGroup({
        dataAbstraction: ctx.dataAbstraction,
        userId: ctx.userId,

        groupId: input.destGroupId,
        groupMainPageId: input.pageId,
        groupIsPersonal: false,

        ...input.groupCreation,

        dtrx,
      });
    }

    return await allAsyncProps({
      pageEncryptedRelativeTitle: (async () =>
        await ctx.dataAbstraction.hget(
          'page',
          input.pageId,
          'encrypted-relative-title',
        ))(),
      pageEncryptedAbsoluteTitle: (async () =>
        await ctx.dataAbstraction.hget(
          'page',
          input.pageId,
          'encrypted-absolute-title',
        ))(),

      pageEncryptedUpdates: (async () => {
        const pageUpdates = await getPageUpdates(input.pageId);

        state.lastUpdateIndex = pageUpdates.at(-1)?.[0] ?? -1;

        return pageUpdates.map((pageUpdate) => pageUpdate[1]);
      })(),
      pageEncryptedSnapshots: (async () =>
        objFromEntries(
          (
            await PageSnapshotModel.query(dtrx.trx)
              .where('page_id', input.pageId)
              .select('id', 'encrypted_symmetric_key', 'encrypted_data')
              .orderBy('id')
          ).map(({ id, encrypted_symmetric_key, encrypted_data }) => [
            id,
            {
              encryptedSymmetricKey: encrypted_symmetric_key,
              encryptedData: encrypted_data,
            },
          ]),
        ))(),
    });
  });
}

export async function moveStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof moveStep2Input, State>) {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Set page as main page of destination group

    if (state.setAsMainPage) {
      const [destGroupOldMainPageId, destGroupMemberId] =
        await ctx.dataAbstraction.mhget([
          hget('group', state.destGroupId, 'main-page-id'),
          hget('group', state.destGroupId, 'user-id'),
        ]);

      const oldLastParentId = await ctx.dataAbstraction.hget(
        'user-page',
        `${ctx.userId}:${destGroupOldMainPageId}`,
        'last-parent-id',
      );

      // Replacing main page of personal group
      // Update last parent IDs of relevant pages

      if (
        ctx.userId === destGroupMemberId &&
        state.pageId !== destGroupOldMainPageId
      ) {
        await ctx.dataAbstraction.patch(
          'user-page',
          `${ctx.userId}:${state.pageId}`,
          { last_parent_id: oldLastParentId },
          { dtrx },
        );

        // Not `patch`: a main page that was moved in may have no row yet
        await ctx.dataAbstraction.hmset(
          'user-page',
          `${ctx.userId}:${destGroupOldMainPageId}`,
          { 'last-parent-id': state.pageId },
          { dtrx },
        );
      }

      // Set page as main page of destination group

      await ctx.dataAbstraction.patch(
        'group',
        state.destGroupId,
        { main_page_id: state.pageId },
        { dtrx },
      );
    }

    // Moving page to a different group, reencrypt all page data

    if (state.sourceGroupId !== state.destGroupId) {
      // Only pages in their owner's personal group take one of the free slots
      await releaseFreePageSlot({
        ctx,
        pageId: state.pageId,
        groupId: state.sourceGroupId,
        dtrx,
      });

      await ctx.dataAbstraction.patch(
        'page',
        state.pageId,
        {
          group_id: state.destGroupId,
          encrypted_symmetric_keyring: input.pageEncryptedSymmetricKeyring,
          encrypted_relative_title: input.pageEncryptedRelativeTitle,
          encrypted_absolute_title: input.pageEncryptedAbsoluteTitle,
        },
        { dtrx },
      );

      // The page gets a new key and the old one is not carried over: a
      // snapshot left out could never be read again
      const snapshots = await PageSnapshotModel.query(dtrx.trx)
        .where('page_id', state.pageId)
        .select('id');

      if (snapshots.some(({ id }) => !has(input.pageEncryptedSnapshots, id))) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'The page changed while it was being moved. Try again.',
        });
      }

      await updatePageSnapshots({
        pageId: state.pageId,
        snapshots: objEntries(input.pageEncryptedSnapshots),
        dtrx,
      });

      // Editors don't take the page's lock: what one of them wrote since the
      // first step is not in the merged update, and must not be deleted
      await PageUpdateModel.query(dtrx.trx)
        .where('page_id', state.pageId)
        .where('index', '<=', state.lastUpdateIndex ?? -1)
        .delete();

      if (
        (await PageUpdateModel.query(dtrx.trx)
          .where('page_id', state.pageId)
          .first()) != null
      ) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'The page changed while it was being moved. Try again.',
        });
      }

      await PageUpdateModel.query(dtrx.trx).insert({
        page_id: state.pageId,
        index: 0,
        encrypted_data: input.pageEncryptedUpdate,
      });

      await bumpRecentItem({
        userId: ctx.userId,

        itemType: 'group',
        itemId: state.destGroupId,

        dataAbstraction: ctx.dataAbstraction,
        dtrx,
      });
    }
  });
}
