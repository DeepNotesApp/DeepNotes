import type { GroupMemberModel } from '@deeplib/db';
import { GroupJoinInvitationModel } from '@deeplib/db';
import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { getGroupMembers } from 'src/utils/groups';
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

export const acceptStep1Input = z.object({
  groupId: z.string().refine(isNanoID),

  userEncryptedName: valueBytes(),
});

export const acceptStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsJoinInvitationsAccept(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof acceptStep1Input>, State>({
    routes,
    url: '/trpc/groups.joinInvitations.accept',

    async lockCommunication({ ctx, input, communicate }) {
      await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
        (signals) => communicate({}, signals),
      );
    },

    steps: [
      defineStep(acceptStep1Input, acceptStep1),
      defineStep(acceptStep2Input, acceptStep2),
    ],
  });
}

export async function acceptStep1({
  ctx,
  input,
  state,
}: StepOpts<typeof acceptStep1Input, State>): Promise<NotificationsResponse> {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Assert that user is subscribed

    await ctx.assertUserSubscribed({ userId: ctx.userId });

    // Check if there's a pending invitation

    if (
      !(await ctx.dataAbstraction.hget(
        'group-join-invitation',
        `${input.groupId}:${ctx.userId}`,
        'exists',
      ))
    ) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'No pending invitation.',
      });
    }

    // Accept join invitation

    const groupJoinInvitation = await GroupJoinInvitationModel.query(
      dtrx.trx,
    ).findById([input.groupId, ctx.userId]);

    if (groupJoinInvitation == null) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Group join invitation not found.',
      });
    }

    await Promise.all([
      ctx.dataAbstraction.delete(
        'group-join-invitation',
        `${input.groupId}:${ctx.userId}`,
        { dtrx },
      ),

      ctx.dataAbstraction.insert(
        'group-member',
        `${input.groupId}:${ctx.userId}`,
        {
          ...groupJoinInvitation,

          inviter_id: undefined,

          creation_date: undefined,

          encrypted_name: input.userEncryptedName,
        } as unknown as Partial<GroupMemberModel>,
        { dtrx },
      ),
    ]);

    // Return notification recipients

    return answerWithRecipients(
      ctx,
      state,
      await getGroupMembers(input.groupId),
    );
  });
}

export async function acceptStep2({
  ctx,
  input,
  state,
}: StepOpts<typeof acceptStep2Input, State>) {
  await notifyFlowRecipients(
    ctx,
    state,
    'group-invitation-accepted',
    input.notifications,
  );
}
