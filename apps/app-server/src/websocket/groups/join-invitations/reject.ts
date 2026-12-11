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
});

export const rejectStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsJoinInvitationsReject(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof rejectStep1Input>, State>({
    routes,
    url: '/trpc/groups.joinInvitations.reject',

    async lockCommunication({ ctx, input, communicate }) {
      await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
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
    // Check pending invitation

    if (
      !(await ctx.dataAbstraction.hget(
        'group-join-invitation',
        `${input.groupId}:${ctx.userId}`,
        'exists',
      ))
    ) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'No pending join invitation.',
      });
    }

    // Delete join request

    await ctx.dataAbstraction.delete(
      'group-join-invitation',
      `${input.groupId}:${ctx.userId}`,
      { dtrx },
    );

    // Return notification recipients

    return answerWithRecipients(
      ctx,
      state,
      await getGroupManagers(input.groupId),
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
    'group-invitation-rejected',
    input.notifications,
  );
}
