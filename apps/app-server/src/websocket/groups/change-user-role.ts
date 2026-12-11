import { hget } from '@deeplib/data';
import { canChangeRole } from '@deeplib/misc';
import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import {
  countGroupOwners,
  getGroupMembers,
  GroupRoleEnum,
} from 'src/utils/groups';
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

export const changeUserRoleStep1Input = z.object({
  groupId: z.string().refine(isNanoID),

  patientId: z.string().refine(isNanoID),
  requestedRole: GroupRoleEnum,
});

export const changeUserRoleStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsChangeUserRole(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof changeUserRoleStep1Input>, State>({
    routes,
    url: '/trpc/groups.changeUserRole',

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
      defineStep(changeUserRoleStep1Input, changeUserRoleStep1),
      defineStep(changeUserRoleStep2Input, changeUserRoleStep2),
    ],
  });
}

export async function changeUserRoleStep1({
  ctx,
  input,
  state,
}: StepOpts<
  typeof changeUserRoleStep1Input,
  State
>): Promise<NotificationsResponse> {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Assert agent is subscribed

    await ctx.assertUserSubscribed({ userId: ctx.userId });

    // Check sufficient permissions

    const [agentRole, patientRole] = await ctx.dataAbstraction.mhget([
      hget('group-member', `${input.groupId}:${ctx.userId}`, 'role'),
      hget('group-member', `${input.groupId}:${input.patientId}`, 'role'),
    ]);

    if (!canChangeRole(agentRole, patientRole, input.requestedRole)) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Insufficient permissions.',
      });
    }

    // Check if there is at least one owner left

    if (
      patientRole === 'owner' &&
      input.requestedRole !== 'owner' &&
      (await countGroupOwners(input.groupId)) <= 1
    ) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You cannot remove all group owners.',
      });
    }

    await ctx.dataAbstraction.patch(
      'group-member',
      `${input.groupId}:${input.patientId}`,
      { role: input.requestedRole },
      { dtrx },
    );

    return answerWithRecipients(
      ctx,
      state,
      await getGroupMembers(input.groupId),
    );
  });
}

export async function changeUserRoleStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof changeUserRoleStep2Input, State>) {
  await notifyFlowRecipients(
    ctx,
    state,
    'group-member-role-changed',
    input.notifications,
  );
}
