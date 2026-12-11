import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  rejectStep1,
  rejectStep1Input,
  rejectStep2,
  rejectStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/join-invitations/reject';
import { groupInvitationNames } from 'src/core/computed/graph';
import { createNotifications } from 'src/core/notification-crypto';
import { authStore } from 'src/core/stores';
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

  async function step1(): Promise<StepInput<typeof rejectStep1Input>> {
    return {
      groupId: input.groupId,
    };
  }

  async function step2(
    input_: StepOutput<typeof rejectStep1>,
  ): Promise<StepInput<typeof rejectStep2Input>> {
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

  async function step3(_input: StepOutput<typeof rejectStep2>) {
    //
  }

  return promise;
}
