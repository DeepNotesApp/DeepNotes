import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  cancelStep1,
  cancelStep1Input,
  cancelStep2,
  cancelStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/join-requests/cancel';
import { groupRequestNames } from 'src/core/computed/graph';
import { createNotifications } from 'src/core/notification-crypto';
import { authStore } from 'src/core/stores';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

export async function cancelJoinRequest(input: { groupId: string }) {
  const agentName = await groupRequestNames()(
    `${input.groupId}:${authStore().userId}`,
  ).getAsync();

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.joinRequests.cancel`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof cancelStep1Input>> {
    return {
      groupId: input.groupId,
    };
  }

  async function step2(
    input_: StepOutput<typeof cancelStep1>,
  ): Promise<StepInput<typeof cancelStep2Input>> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        notifications: {
          agent: {
            groupId: input.groupId,

            // You canceled your join request.
          },

          observers: {
            groupId: input.groupId,

            agentName: agentName.text,

            // ${agentName} canceled their join request.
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
