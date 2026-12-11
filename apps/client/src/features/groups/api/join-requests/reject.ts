import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  rejectStep1,
  rejectStep1Input,
  rejectStep2,
  rejectStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/join-requests/reject';
import { groupMemberNames } from 'src/core/computed/graph';
import { groupNames } from 'src/core/computed/graph';
import { groupRequestNames } from 'src/core/computed/graph';
import { createNotifications } from 'src/core/notification-crypto';
import { authStore } from 'src/core/stores';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

export async function rejectJoinRequest(input: {
  groupId: string;
  patientId: string;
}) {
  const [groupName, agentName, targetName] = await Promise.all([
    groupNames()(input.groupId).getAsync(),
    groupMemberNames()(`${input.groupId}:${authStore().userId}`).getAsync(),
    groupRequestNames()(`${input.groupId}:${input.patientId}`).getAsync(),
  ]);

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.joinRequests.reject`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof rejectStep1Input>> {
    return {
      groupId: input.groupId,

      patientId: input.patientId,
    };
  }

  async function step2(
    input_: StepOutput<typeof rejectStep1>,
  ): Promise<StepInput<typeof rejectStep2Input>> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        patientId: input.patientId,

        notifications: {
          agent: {
            groupId: input.groupId,

            groupName: groupName.text,

            targetName: targetName.text,

            // You rejected the join request of ${targetName}.
          },

          target: {
            groupId: input.groupId,

            // Your join request was rejected.
          },

          observers: {
            groupId: input.groupId,

            groupName: groupName.text,

            agentName: agentName.text,
            targetName: targetName.text,

            // ${agentName} rejected the join request of ${targetName}.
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
