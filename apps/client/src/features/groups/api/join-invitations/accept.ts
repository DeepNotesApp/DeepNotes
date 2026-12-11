import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  acceptStep1,
  acceptStep1Input,
  acceptStep2,
  acceptStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/join-invitations/accept';
import { createKeyring } from '@stdlib/crypto';
import { textToBytes } from '@stdlib/misc';
import { createNotifications } from 'src/core/notification-crypto';
import {
  assertGroupDisplayName,
  rememberSelfUserName,
} from 'src/core/self-user-name';
import { clientServices } from 'src/core/services';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

const services = clientServices();

export async function acceptJoinInvitation(input: {
  groupId: string;
  userName: string;
}) {
  assertGroupDisplayName(input.userName);

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.joinInvitations.accept`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof acceptStep1Input>> {
    const groupPublicKeyring = createKeyring(
      await services.realtime.hget('group', input.groupId, 'public-keyring'),
    );

    const userEncryptedName = services.keyPair.encrypt(
      textToBytes(input.userName),
      groupPublicKeyring,
      { padding: true },
    );

    return {
      groupId: input.groupId,

      userEncryptedName,
    };
  }

  async function step2(
    input_: StepOutput<typeof acceptStep1>,
  ): Promise<StepInput<typeof acceptStep2Input>> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        notifications: {
          agent: {
            groupId: input.groupId,

            // You have accepted the invitation to join the group.
          },

          observers: {
            groupId: input.groupId,

            agentName: input.userName,

            // ${agentName} has accepted the invitation to join the group.
          },
        },
      }),
    };
  }

  async function step3(_input: StepOutput<typeof acceptStep2>) {
    //
  }

  const result = await promise;

  await rememberSelfUserName(input.userName);

  return result;
}
