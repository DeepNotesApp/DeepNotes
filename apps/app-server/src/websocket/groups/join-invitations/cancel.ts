import { hget } from '@deeplib/data';
import { canManageRole } from '@deeplib/misc';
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

  patientId: z.string().refine(isNanoID),
});

export const cancelStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsJoinInvitationsCancel(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof cancelStep1Input>, State>({
    routes,
    url: '/trpc/groups.joinInvitations.cancel',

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

    // Check sufficient permissions

    const [agentRole, targetRole] = await ctx.dataAbstraction.mhget([
      hget('group-member', `${input.groupId}:${ctx.userId}`, 'role'),
      hget(
        'group-join-invitation',
        `${input.groupId}:${input.patientId}`,
        'role',
      ),
    ]);

    if (!canManageRole(agentRole, targetRole)) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Insufficient permissions.',
      });
    }

    // Check if has pending invitation

    if (
      !(await ctx.dataAbstraction.hget(
        'group-join-invitation',
        `${input.groupId}:${input.patientId}`,
        'exists',
      ))
    ) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'No pending invitation.',
      });
    }

    // Cancel invitation

    await ctx.dataAbstraction.delete(
      'group-join-invitation',
      `${input.groupId}:${input.patientId}`,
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

export async function cancelStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof cancelStep2Input, State>) {
  await notifyFlowRecipients(
    ctx,
    state,
    'group-invitation-canceled',
    input.notifications,
  );
}
