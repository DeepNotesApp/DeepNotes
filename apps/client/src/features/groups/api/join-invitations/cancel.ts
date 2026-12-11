import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  cancelStep1,
  cancelStep1Input,
  cancelStep2,
  cancelStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/join-invitations/cancel';
import { groupInvitationNames } from 'src/core/computed/graph';
import { groupMemberNames } from 'src/core/computed/graph';
import { groupNames } from 'src/core/computed/graph';
import { createNotifications } from 'src/core/notification-crypto';
import { authStore } from 'src/core/stores';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

export async function cancelJoinInvitation(input: {
  groupId: string;
  patientId: string;
}) {
  const [groupName, agentName, targetName] = await Promise.all([
    groupNames()(input.groupId).getAsync(),

    groupMemberNames()(`${input.groupId}:${authStore().userId}`).getAsync(),
    groupInvitationNames()(`${input.groupId}:${input.patientId}`).getAsync(),
  ]);

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.joinInvitations.cancel`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof cancelStep1Input>> {
    return {
      groupId: input.groupId,

      patientId: input.patientId,
    };
  }

  async function step2(
    input_: StepOutput<typeof cancelStep1>,
  ): Promise<StepInput<typeof cancelStep2Input>> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        patientId: input.patientId,

        notifications: {
          agent: {
            groupId: input.groupId,

            groupName: groupName.text,
            targetName: targetName.text,

            // You have canceled the invitation of ${targetName} to join the group.
          },

          target: {
            groupId: input.groupId,

            // Your invitation to join the group has been canceled.
          },

          observers: {
            groupId: input.groupId,

            groupName: groupName.text,
            agentName: agentName.text,
            targetName: targetName.text,

            // ${agentName} has canceled the invitation of ${targetName} to join the group.
          },
        },
      }),
    };
  }

  async function step3(_input: StepOutput<typeof cancelStep2>) {
    //
  }

  return promise;
}
