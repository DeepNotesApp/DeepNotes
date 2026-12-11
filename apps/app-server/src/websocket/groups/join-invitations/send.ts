import { canManageRole } from '@deeplib/misc';
import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { getGroupManagers, GroupRoleEnum } from 'src/utils/groups';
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
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

export const sendStep1Input = z.object({
  groupId: z.string().refine(isNanoID),

  patientId: z.string().refine(isNanoID),
  invitationRole: GroupRoleEnum,

  encryptedAccessKeyring: valueBytes(),
  encryptedInternalKeyring: valueBytes(),

  userEncryptedName: valueBytes(),
  userEncryptedNameForUser: valueBytes(),
});

export const sendStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsJoinInvitationsSend(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof sendStep1Input>, State>({
    routes,
    url: '/trpc/groups.joinInvitations.send',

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
      defineStep(sendStep1Input, sendStep1),
      defineStep(sendStep2Input, sendStep2),
    ],
  });
}

export async function sendStep1({
  ctx,
  input,
  state,
}: StepOpts<typeof sendStep1Input, State>): Promise<NotificationsResponse> {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Assert that user is subscribed

    await ctx.assertUserSubscribed({ userId: ctx.userId });

    // Check if agent has sufficient permissions

    const agentRole = await ctx.dataAbstraction.hget(
      'group-member',
      `${input.groupId}:${ctx.userId}`,
      'role',
    );

    if (!canManageRole(agentRole, input.invitationRole)) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Insufficient permissions',
      });
    }

    // Check if target can be invited

    const [groupJoinInvitationExists, groupMemberExists] = await Promise.all([
      ctx.dataAbstraction.hget(
        'group-join-invitation',
        `${input.groupId}:${input.patientId}`,
        'exists',
      ),

      ctx.dataAbstraction.hget(
        'group-member',
        `${input.groupId}:${input.patientId}`,
        'exists',
      ),
    ]);

    if (groupJoinInvitationExists) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Invitation already exists',
      });
    }

    if (groupMemberExists) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'User is already a member of the group.',
      });
    }

    // Create invitation

    const groupIsPublic = await ctx.dataAbstraction.hget(
      'group',
      input.groupId,
      'is-public',
    );

    await Promise.all([
      ctx.dataAbstraction.delete(
        'group-join-request',
        `${input.groupId}:${input.patientId}`,
        { dtrx },
      ),

      ctx.dataAbstraction.insert(
        'group-join-invitation',
        `${input.groupId}:${input.patientId}`,
        {
          group_id: input.groupId,
          user_id: input.patientId,

          inviter_id: ctx.userId,

          role: input.invitationRole,

          encrypted_access_keyring: groupIsPublic
            ? null
            : input.encryptedAccessKeyring,

          encrypted_internal_keyring: input.encryptedInternalKeyring,

          encrypted_name: input.userEncryptedName,
          encrypted_name_for_user: input.userEncryptedNameForUser,
        },
        { dtrx },
      ),
    ]);

    return answerWithRecipients(
      ctx,
      state,
      await getGroupManagers(input.groupId, [input.patientId]),
    );
  });
}

export async function sendStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof sendStep2Input, State>) {
  await notifyFlowRecipients(
    ctx,
    state,
    'group-invitation-sent',
    input.notifications,
  );
}
