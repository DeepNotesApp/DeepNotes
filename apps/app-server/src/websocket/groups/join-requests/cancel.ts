import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { getGroupManagers } from 'src/utils/groups';
import type {
  NotificationFlowState,
  NotificationsResponse,
} from 'src/utils/notifications';
import {
  answerWithRecipients,
  notifyFlowRecipients,
} from 'src/utils/notifications';
import { notificationsRequestSchema } from 'src/utils/notifications';
import type { StepOpts, WebsocketRoutes } from 'src/utils/websocket-endpoints';
import {
  createWebsocketEndpoint,
  defineStep,
} from 'src/utils/websocket-endpoints';
import { z } from 'zod';

export const cancelStep1Input = z.object({
  groupId: z.string().refine(isNanoID),
});

export const cancelStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsJoinRequestsCancel(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof cancelStep1Input>, State>({
    routes,
    url: '/trpc/groups.joinRequests.cancel',

    async lockCommunication({ ctx, input, communicate }) {
      await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
        (signals) => communicate({}, signals),
      );
    },

    steps: [
      defineStep(cancelStep1Input, cancelStep1),
      defineStep(cancelStep2Input, cancelStep2),
    ],
  });
}

export async function cancelStep1({
  ctx,
  input,
  state,
}: StepOpts<typeof cancelStep1Input, State>): Promise<NotificationsResponse> {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Assert that user is subscribed

    await ctx.assertUserSubscribed({ userId: ctx.userId });

    // Check if user has a pending request

    if (
      (await ctx.dataAbstraction.hget(
        'group-join-request',
        `${input.groupId}:${ctx.userId}`,
        'rejected',
      )) !== false
    ) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'No pending join request.',
      });
    }

    // Delete the join request

    await ctx.dataAbstraction.delete(
      'group-join-request',
      `${input.groupId}:${ctx.userId}`,
      { dtrx },
    );

    return answerWithRecipients(
      ctx,
      state,
      await getGroupManagers(input.groupId),
    );
  });
}

export async function cancelStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof cancelStep2Input, State>) {
  await notifyFlowRecipients(
    ctx,
    state,
    'group-request-canceled',
    input.notifications,
  );
}
