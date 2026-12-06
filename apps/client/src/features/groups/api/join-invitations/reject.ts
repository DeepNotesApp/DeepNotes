import type {
  rejectProcedureStep1,
  rejectProcedureStep2,
} from '@deepnotes/app-server/src/websocket/groups/join-invitations/reject';
import { groupInvitationNames } from 'src/core/computed/graph';
import { authStore } from 'src/core/stores';
import { createNotifications } from 'src/features/notifications/create-notifications';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

export async function rejectJoinInvitation(input: { groupId: string }) {
  const agentName = await groupInvitationNames()(
    `${input.groupId}:${authStore().userId}`,
  ).getAsync();

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.joinInvitations.reject`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<
    (typeof rejectProcedureStep1)['_def']['_input_in']
  > {
    return {
      groupId: input.groupId,
    };
  }

  async function step2(
    input_: (typeof rejectProcedureStep1)['_def']['_output_out'],
  ): Promise<(typeof rejectProcedureStep2)['_def']['_input_in']> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        notifications: {
          agent: {
            groupId: input.groupId,

            // You have rejected the invitation to join the group.
          },

          observers: {
            groupId: input.groupId,

            agentName: agentName.text,

            // ${agentName} has rejected the invitation to join the group.
          },
        },
      }),
    };
  }

  async function step3(
    _input: (typeof rejectProcedureStep2)['_def']['_output_out'],
  ) {
    //
  }

  return promise;
}
