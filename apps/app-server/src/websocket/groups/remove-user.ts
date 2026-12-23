import { hget } from '@deeplib/data';
import { canManageRole } from '@deeplib/misc';
import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { countGroupOwners, getGroupMembers } from 'src/utils/groups';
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

export const removeUserStep1Input = z.object({
  groupId: z.string().refine(isNanoID),

  patientId: z.string().refine(isNanoID),
});

export const removeUserStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsRemoveUser(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof removeUserStep1Input>, State>({
    routes,
    url: '/trpc/groups.removeUser',

    async lockCommunication({ ctx, input, communicate }) {
      await ctx.usingLocks(
        [
          `user-lock:${ctx.userId}`,
          ...(input.patientId !== ctx.userId
            ? [`user-lock:${input.patientId}`]
            : []),
          `group-lock:${input.groupId}`,
        ],
        (signals) => communicate({}, signals),
      );
    },

    steps: [
      defineStep(removeUserStep1Input, removeUserStep1),
      defineStep(removeUserStep2Input, removeUserStep2),
    ],
  });
}

export async function removeUserStep1({
  ctx,
  input,
  state,
}: StepOpts<
  typeof removeUserStep1Input,
  State
>): Promise<NotificationsResponse> {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Managing members needs Pro, leaving does not

    if (ctx.userId !== input.patientId) {
      await ctx.assertUserSubscribed({ userId: ctx.userId });
    }

    // Check sufficient permissions

    const [agentRole, targetRole] = await ctx.dataAbstraction.mhget([
      hget('group-member', `${input.groupId}:${ctx.userId}`, 'role'),
      hget('group-member', `${input.groupId}:${input.patientId}`, 'role'),
    ]);

    // Leaving takes a membership: the answer lists the group's members
    const allowed =
      ctx.userId === input.patientId
        ? targetRole != null
        : canManageRole(agentRole, targetRole);

    if (!allowed) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Insufficient permissions.',
      });
    }

    // Check if is removing all group owners

    if (
      targetRole === 'owner' &&
      (await countGroupOwners(input.groupId)) <= 1
    ) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Cannot remove the all group owners.',
      });
    }

    // Remove group member

    await ctx.dataAbstraction.delete(
      'group-member',
      `${input.groupId}:${input.patientId}`,
      { dtrx },
    );

    // Return notification recipients

    return answerWithRecipients(
      ctx,
      state,
      await getGroupMembers(input.groupId, [input.patientId]),
    );
  });
}

export async function removeUserStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof removeUserStep2Input, State>) {
  await notifyFlowRecipients(
    ctx,
    state,
    'group-member-removed',
    input.notifications,
  );
}
