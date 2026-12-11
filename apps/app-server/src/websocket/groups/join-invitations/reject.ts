import { isNanoID, objFromEntries } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import type { InferProcedureInput, InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { getGroupManagers } from 'src/utils/groups';
import type { NotificationsResponse } from 'src/utils/notifications';
import { notifyUsers } from 'src/utils/notifications';
import { notificationsRequestSchema } from 'src/utils/notifications';
import type { WebsocketRoutes } from 'src/utils/websocket-endpoints';
import { createWebsocketEndpoint } from 'src/utils/websocket-endpoints';
import { z } from 'zod';

const baseProcedureStep1 = authProcedure.input(
  z.object({
    groupId: z.string().refine(isNanoID),
  }),
);
export const rejectProcedureStep1 = baseProcedureStep1.mutation(rejectStep1);

const baseProcedureStep2 = authProcedure.input(notificationsRequestSchema);
export const rejectProcedureStep2 = baseProcedureStep2.mutation(rejectStep2);

export function registerGroupsJoinInvitationsReject(routes: WebsocketRoutes) {
  createWebsocketEndpoint<InferProcedureInput<typeof baseProcedureStep1>>({
    routes,
    url: '/trpc/groups.joinInvitations.reject',

    async lockCommunication({ ctx, input, performCommunication }) {
      await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
        performCommunication,
      );
    },

    procedures: [
      [rejectProcedureStep1, rejectStep1],
      [rejectProcedureStep2, rejectStep2],
    ],
  });
}

export async function rejectStep1({
  ctx,
  input,
}: InferProcedureOpts<
  typeof baseProcedureStep1
>): Promise<NotificationsResponse> {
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

    return {
      notificationRecipients: objFromEntries(
        (await getGroupManagers(input.groupId)).map(
          ({ userId, publicKeyring }) => [
            userId,
            { publicKeyring: publicKeyring },
          ],
        ),
      ),
    };
  });
}

export async function rejectStep2({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedureStep2>) {
  await notifyUsers(
    ctx.dataAbstraction,
    input.notifications.map(({ recipients, encryptedContent }) => ({
      type: 'group-invitation-rejected',

      recipients,
      encryptedContent,
    })),
  );
}
