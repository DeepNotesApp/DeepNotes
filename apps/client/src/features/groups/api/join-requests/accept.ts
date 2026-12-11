import type { GroupRoleID } from '@deeplib/misc';
import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  acceptStep1,
  acceptStep1Input,
  acceptStep2,
  acceptStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/join-requests/accept';
import { createKeyring } from '@stdlib/crypto';
import { groupAccessKeyrings } from 'src/core/computed/graph';
import { groupInternalKeyrings } from 'src/core/computed/graph';
import { groupMemberNames } from 'src/core/computed/graph';
import { groupNames } from 'src/core/computed/graph';
import { groupRequestNames } from 'src/core/computed/graph';
import { createNotifications } from 'src/core/notification-crypto';
import { clientServices } from 'src/core/services';
import { authStore } from 'src/core/stores';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

const services = clientServices();

export async function acceptJoinRequest(input: {
  groupId: string;
  patientId: string;
  targetRole: GroupRoleID;
}) {
  const [
    accessKeyring,
    groupInternalKeyring,

    userPublicKeyring,

    groupName,
    agentName,
    targetName,
  ] = await Promise.all([
    groupAccessKeyrings()(input.groupId).getAsync(),
    groupInternalKeyrings()(input.groupId).getAsync(),

    (async () =>
      createKeyring(
        await services.realtime.hget('user', input.patientId, 'public-keyring'),
      ))(),

    groupNames()(input.groupId).getAsync(),
    groupMemberNames()(`${input.groupId}:${authStore().userId}`).getAsync(),
    groupRequestNames()(`${input.groupId}:${input.patientId}`).getAsync(),
  ]);

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.joinRequests.accept`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof acceptStep1Input>> {
    if (accessKeyring == null || groupInternalKeyring == null) {
      throw new Error('Group keyrings not found.');
    }

    return {
      groupId: input.groupId,

      patientId: input.patientId,
      targetRole: input.targetRole,

      encryptedAccessKeyring: accessKeyring.wrapAsymmetric(
        services.keyPair,
        userPublicKeyring,
      ).wrappedValue,
      encryptedInternalKeyring: groupInternalKeyring.wrapAsymmetric(
        services.keyPair,
        userPublicKeyring,
      ).wrappedValue,
    };
  }

  async function step2(
    input_: StepOutput<typeof acceptStep1>,
  ): Promise<StepInput<typeof acceptStep2Input>> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        patientId: input.patientId,

        notifications: {
          agent: {
            groupId: input.groupId,

            groupName: groupName.text,
            targetName: targetName.text,

            // You have accepted the join request of ${targetName}.
          },

          target: {
            groupId: input.groupId,

            groupName: groupName.text,

            // Your join request was accepted.
          },

          observers: {
            groupId: input.groupId,

            groupName: groupName.text,
            agentName: agentName.text,
            targetName: targetName.text,

            // ${agentName} has accepted the join request of ${targetName}.
          },
        },
      }),
    };
  }

  async function step3(_input: StepOutput<typeof acceptStep2>) {
    //
  }

  return promise;
}
