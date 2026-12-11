import { cipherContext } from '@deeplib/misc';
import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  sendStep1,
  sendStep1Input,
  sendStep2,
  sendStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/join-requests/send';
import { createKeyring } from '@stdlib/crypto';
import { textToBytes } from '@stdlib/misc';
import { createNotifications } from 'src/core/notification-crypto';
import {
  assertGroupDisplayName,
  rememberSelfUserName,
} from 'src/core/self-user-name';
import { clientServices } from 'src/core/services';
import { authStore } from 'src/core/stores';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

const services = clientServices();

export async function sendJoinRequest(input: {
  groupId: string;
  userName: string;
}) {
  assertGroupDisplayName(input.userName);

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.joinRequests.send`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof sendStep1Input>> {
    const groupPublicKeyring = createKeyring(
      await services.realtime.hget('group', input.groupId, 'public-keyring'),
    );

    return {
      groupId: input.groupId,

      encryptedUserName: services.keyPair.encrypt(
        textToBytes(input.userName),
        groupPublicKeyring,
        { padding: true },
      ),
      encryptedUserNameForUser: services.symmetricKeyring.encrypt(
        textToBytes(input.userName),
        {
          padding: true,
          associatedData: cipherContext('GroupJoinRequestUserNameForUser', {
            groupId: input.groupId,
            userId: authStore().userId,
          }),
        },
      ),
    };
  }

  async function step2(
    input_: StepOutput<typeof sendStep1>,
  ): Promise<StepInput<typeof sendStep2Input>> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        notifications: {
          agent: {
            groupId: input.groupId,

            // You have sent a join request.
          },

          observers: {
            groupId: input.groupId,

            agentId: authStore().userId,
            agentName: input.userName,

            // ${agentName} has sent a join request.
          },
        },
      }),
    };
  }

  async function step3(_input: StepOutput<typeof sendStep2>) {
    //
  }

  const result = await promise;

  await rememberSelfUserName(input.userName);

  return result;
}
