import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  removeUserStep1,
  removeUserStep1Input,
  removeUserStep2,
  removeUserStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/remove-user';
import { groupMemberNames } from 'src/core/computed/graph';
import { groupNames } from 'src/core/computed/graph';
import { createNotifications } from 'src/core/notification-crypto';
import { authStore } from 'src/core/stores';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

export async function removeGroupUser(input: {
  groupId: string;
  patientId: string;
}) {
  const agentId = authStore().userId;

  const [groupName, agentName, targetName] = await Promise.all([
    groupNames()(input.groupId).getAsync(),

    groupMemberNames()(`${input.groupId}:${agentId}`).getAsync(),
    groupMemberNames()(`${input.groupId}:${input.patientId}`).getAsync(),
  ]);

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.removeUser`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof removeUserStep1Input>> {
    return {
      groupId: input.groupId,
      patientId: input.patientId,
    };
  }

  async function step2(
    input_: StepOutput<typeof removeUserStep1>,
  ): Promise<StepInput<typeof removeUserStep2Input>> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        patientId: input.patientId,

        notifications: {
          agent: {
            groupId: input.groupId,

            removed: agentId !== input.patientId,

            groupName: groupName.text,
            targetName: targetName.text,

            // You left the group.
            // You removed ${targetName} from the group.
          },

          ...(agentId !== input.patientId
            ? {
                target: {
                  groupId: input.groupId,

                  removed: true,

                  groupName: groupName.text,

                  // You were removed from the group.
                },
              }
            : {}),

          observers: {
            groupId: input.groupId,

            removed: agentId !== input.patientId,

            groupName: groupName.text,
            agentName: agentName.text,
            ...(agentId !== input.patientId
              ? { targetName: targetName.text }
              : {}),

            // ${agentName} left the group.
            // ${agentName} removed ${targetName} from the group.
          },
        },
      }),
    };
  }

  async function step3(_input: StepOutput<typeof removeUserStep2>) {
    //
  }

  return promise;
}
