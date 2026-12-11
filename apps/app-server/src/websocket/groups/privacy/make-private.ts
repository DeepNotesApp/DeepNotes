import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import {
  getGroupKeyRotationValues,
  groupKeyRotationSchema,
  rotateGroupKeys,
} from 'src/utils/group-key-rotation';
import type { StepOpts, WebsocketRoutes } from 'src/utils/websocket-endpoints';
import {
  createWebsocketEndpoint,
  defineStep,
} from 'src/utils/websocket-endpoints';
import { z } from 'zod';

export const makePrivateStep1Input = z.object({
  groupId: z.string().refine(isNanoID),
});

export const makePrivateStep2Input = groupKeyRotationSchema;

interface State {
  groupId: string;
}

export function registerGroupsMakePrivate(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof makePrivateStep1Input>, State>({
    routes,
    url: '/trpc/groups.privacy.makePrivate',

    async lockCommunication({ ctx, input, communicate }) {
      await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
        (signals) => communicate({ groupId: input.groupId }, signals),
      );
    },

    steps: [
      defineStep(makePrivateStep1Input, makePrivateStep1),
      defineStep(makePrivateStep2Input, makePrivateStep2),
    ],
  });
}

export async function makePrivateStep1({
  ctx,
  input,
}: StepOpts<typeof makePrivateStep1Input, State>) {
  // Assert that user is subscribed

  await ctx.assertUserSubscribed({ userId: ctx.userId });

  // Check sufficient permissions

  await ctx.assertSufficientGroupPermissions({
    userId: ctx.userId,
    groupId: input.groupId,
    permission: 'editGroupSettings',
  });

  // Check if group is already private

  if (!(await ctx.dataAbstraction.hget('group', input.groupId, 'is-public'))) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Group is already private.',
    });
  }

  // Return group key rotation values

  return await getGroupKeyRotationValues(
    ctx.dataAbstraction,
    input.groupId,
    ctx.userId,
  );
}

export async function makePrivateStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof makePrivateStep2Input, State>) {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    return await rotateGroupKeys({
      dataAbstraction: ctx.dataAbstraction,
      ...input,

      groupId: state.groupId,

      dtrx,
    });
  });
}
