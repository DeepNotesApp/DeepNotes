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

export const rejectStep1Input = z.object({
  groupId: z.string().refine(isNanoID),

  patientId: z.string().refine(isNanoID),
});

export const rejectStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsJoinRequestsReject(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof rejectStep1Input>, State>({
    routes,
    url: '/trpc/groups.joinRequests.reject',

    async lockCommunication({ ctx, input, communicate }) {
      await ctx.usingLocks(
        [
          `user-lock:${ctx.userId}`,
          `user-lock:${input.patientId}`,
          `group-lock:${input.groupId}`,
        ],
        (signals) => communicate({}, signals),
      );
    },

    steps: [
      defineStep(rejectStep1Input, rejectStep1),
      defineStep(rejectStep2Input, rejectStep2),
    ],
  });
}

export async function rejectStep1({
  ctx,
  input,
  state,
}: StepOpts<typeof rejectStep1Input, State>): Promise<NotificationsResponse> {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Assert that user is subscribed

    await ctx.assertUserSubscribed({ userId: ctx.userId });

    // Check sufficient permissions

    await ctx.assertSufficientGroupPermissions({
      userId: ctx.userId,
      groupId: input.groupId,
      permission: 'manageLowerRanks',
    });

    // Check pending request

    if (
      (await ctx.dataAbstraction.hget(
        'group-join-request',
        `${input.groupId}:${input.patientId}`,
        'rejected',
      )) !== false
    ) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'No pending join request',
      });
    }

    // Reject join request

    await ctx.dataAbstraction.patch(
      'group-join-request',
      `${input.groupId}:${input.patientId}`,
      { rejected: true },
      { dtrx },
    );

    // Return notification recipients

    return answerWithRecipients(
      ctx,
      state,
      await getGroupManagers(input.groupId, [input.patientId]),
    );
  });
}

export async function rejectStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof rejectStep2Input, State>) {
  await notifyFlowRecipients(
    ctx,
    state,
    'group-request-rejected',
    input.notifications,
  );
}
