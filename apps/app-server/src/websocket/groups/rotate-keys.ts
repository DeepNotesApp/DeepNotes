import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { getGroupKeyRotationValues } from 'src/utils/group-key-rotation';
import { rotateGroupKeys } from 'src/utils/group-key-rotation';
import { groupKeyRotationSchema } from 'src/utils/group-key-rotation';
import type { StepOpts, WebsocketRoutes } from 'src/utils/websocket-endpoints';
import {
  createWebsocketEndpoint,
  defineStep,
} from 'src/utils/websocket-endpoints';
import { z } from 'zod';

export const rotateKeysStep1Input = z.object({
  groupId: z.string().refine(isNanoID),
});

export const rotateKeysStep2Input = groupKeyRotationSchema;

interface State {
  /**
   * The group that step 1 checked and locked: step 2 rotates that one, whatever
   * the browser sends (it holds no lock for any other)
   */
  groupId: string;
}

export function registerGroupsRotateKeys(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof rotateKeysStep1Input>, State>({
    routes,
    url: '/trpc/groups.rotateKeys',

    async lockCommunication({ ctx, input, communicate }) {
      await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
        (signals) => communicate({ groupId: input.groupId }, signals),
      );
    },

    steps: [
      defineStep(rotateKeysStep1Input, rotateKeysStep1),
      defineStep(rotateKeysStep2Input, rotateKeysStep2),
    ],
  });
}

export async function rotateKeysStep1({
  ctx,
  input,
}: StepOpts<typeof rotateKeysStep1Input, State>) {
  // Check sufficient permissions

  await ctx.assertSufficientGroupPermissions({
    userId: ctx.userId,
    groupId: input.groupId,
    permission: 'manageLowerRanks',
  });

  return await getGroupKeyRotationValues(
    ctx.dataAbstraction,
    input.groupId,
    ctx.userId,
  );
}

export async function rotateKeysStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof rotateKeysStep2Input, State>) {
  const { groupId } = state;

  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // A rotation only renews keys, and whoever manages members may do it.
    // Making the group public or private asks for more, and has its own way
    const isPublic = await ctx.dataAbstraction.hget(
      'group',
      groupId,
      'is-public',
      { dtrx },
    );
    const memberAccessKeyrings = [
      ...Object.values(input.groupMembers),
      ...Object.values(input.groupJoinInvitations),
    ].map((value) => value.encryptedAccessKeyring);

    if (
      (input.groupAccessKeyring != null) !== isPublic ||
      memberAccessKeyrings.some((keyring) => (keyring == null) !== isPublic)
    ) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Rotating keys cannot change who can read the group.',
      });
    }

    return await rotateGroupKeys({
      dataAbstraction: ctx.dataAbstraction,
      ...input,

      groupId,

      dtrx,
    });
  });
}
