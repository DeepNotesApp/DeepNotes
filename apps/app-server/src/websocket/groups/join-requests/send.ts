import type { RateLimitStore } from '@deeplib/data';
import { consumeRateLimit } from '@deeplib/data';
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
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

export const sendStep1Input = z.object({
  groupId: z.string().refine(isNanoID),

  encryptedUserName: valueBytes(),
  encryptedUserNameForUser: valueBytes(),
});

export const sendStep2Input = notificationsRequestSchema;

type State = NotificationFlowState;

export function registerGroupsJoinRequestsSend(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof sendStep1Input>, State>({
    routes,
    url: '/trpc/groups.joinRequests.send',

    async lockCommunication({ ctx, input, communicate }) {
      await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
        (signals) => communicate({}, signals),
      );
    },

    steps: [
      defineStep(sendStep1Input, sendStep1),
      defineStep(sendStep2Input, sendStep2),
    ],
  });
}

// Each request notifies the group's managers, and an account is free
const REQUEST_WINDOW_SECONDS = 24 * 60 * 60;
const REQUESTS_PER_GROUP = 3;
const REQUESTS_PER_USER = 20;

async function assertMaySendJoinRequest(
  limits: RateLimitStore,
  userId: string,
  groupId: string,
) {
  for (const [key, limit] of [
    [`join-request:${userId}:${groupId}`, REQUESTS_PER_GROUP],
    [`join-request:${userId}`, REQUESTS_PER_USER],
  ] as const) {
    if (!(await consumeRateLimit(limits, key, limit, REQUEST_WINDOW_SECONDS))) {
      throw new TRPCError({
        code: 'TOO_MANY_REQUESTS',
        message: 'You have sent a lot of join requests. Try again tomorrow.',
      });
    }
  }
}

export async function sendStep1({
  ctx,
  input,
  state,
}: StepOpts<typeof sendStep1Input, State>): Promise<NotificationsResponse> {
  await assertMaySendJoinRequest(ctx.rateLimits, ctx.userId, input.groupId);

  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    const [
      groupAreJoinRequestsAllowed,
      groupJoinRequestRejected,
      groupMemberRole,
    ] = await Promise.all([
      ctx.dataAbstraction.hget(
        'group',
        input.groupId,
        'are-join-requests-allowed',
      ),

      ctx.dataAbstraction.hget(
        'group-join-request',
        `${input.groupId}:${ctx.userId}`,
        'rejected',
      ),

      ctx.dataAbstraction.hget(
        'group-member',
        `${input.groupId}:${ctx.userId}`,
        'role',
      ),
    ]);

    // Check if group allows join requests

    if (!groupAreJoinRequestsAllowed) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'This group does not allow join requests.',
      });
    }

    // Check if user has been rejected from the group

    if (groupJoinRequestRejected) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Your join request has been rejected.',
      });
    }

    // Check if user is already a member of the group

    if (groupMemberRole != null) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You are already a member of this group.',
      });
    }

    await ctx.dataAbstraction.insert(
      'group-join-request',
      `${input.groupId}:${ctx.userId}`,
      {
        group_id: input.groupId,
        user_id: ctx.userId,

        encrypted_name: input.encryptedUserName,
        encrypted_name_for_user: input.encryptedUserNameForUser,

        rejected: false,
      },
      { dtrx },
    );

    return answerWithRecipients(
      ctx,
      state,
      await getGroupManagers(input.groupId),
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
    'group-request-sent',
    input.notifications,
  );
}
