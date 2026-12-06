import type { GroupRoleID } from '@deeplib/misc';
import type {
  sendProcedureStep1,
  sendProcedureStep2,
} from '@deepnotes/app-server/src/websocket/groups/join-invitations/send';
import { createKeyring } from '@stdlib/crypto';
import { textToBytes } from '@stdlib/misc';
import { groupAccessKeyrings } from 'src/code/pages/computed/graph';
import { groupInternalKeyrings } from 'src/code/pages/computed/graph';
import { groupMemberNames } from 'src/code/pages/computed/graph';
import { groupNames } from 'src/code/pages/computed/graph';
import { createNotifications } from 'src/code/pages/notifications/create-notifications';
import { clientServices } from 'src/code/services';
import { authStore } from 'src/code/stores';
import { createWebsocketRequest } from 'src/code/utils/websocket-requests';

const services = clientServices();

export async function sendJoinInvitation(input: {
  groupId: string;
  inviteeUserId: string;
  inviteeRole: GroupRoleID;
  inviteeUserName: string;
}) {
  const [
    inviteePublicKeyring,
    groupPublicKeyring,

    accessKeyring,
    groupInternalKeyring,

    groupName,
    agentName,
  ] = await Promise.all([
    (async () =>
      createKeyring(
        await services.realtime.hget(
          'user',
          input.inviteeUserId,
          'public-keyring',
        ),
      ))(),
    (async () =>
      createKeyring(
        await services.realtime.hget('group', input.groupId, 'public-keyring'),
      ))(),

    groupAccessKeyrings()(input.groupId).getAsync(),
    groupInternalKeyrings()(input.groupId).getAsync(),

    groupNames()(input.groupId).getAsync(),
    groupMemberNames()(`${input.groupId}:${authStore().userId}`).getAsync(),
  ]);

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.joinInvitations.send`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<
    (typeof sendProcedureStep1)['_def']['_input_in']
  > {
    if (accessKeyring == null || groupInternalKeyring == null) {
      throw new Error('Group keyrings not found.');
    }

    return {
      groupId: input.groupId,

      patientId: input.inviteeUserId,
      invitationRole: input.inviteeRole,

      encryptedAccessKeyring: accessKeyring.wrapAsymmetric(
        services.keyPair,
        inviteePublicKeyring,
      ).wrappedValue,
      encryptedInternalKeyring: groupInternalKeyring.wrapAsymmetric(
        services.keyPair,
        inviteePublicKeyring,
      ).wrappedValue,

      userEncryptedName: services.keyPair.encrypt(
        textToBytes(input.inviteeUserName),
        groupPublicKeyring,
        { padding: true },
      ),
      userEncryptedNameForUser: services.keyPair.encrypt(
        textToBytes(input.inviteeUserName),
        inviteePublicKeyring,
        { padding: true },
      ),
    };
  }

  async function step2(
    input_: (typeof sendProcedureStep1)['_def']['_output_out'],
  ): Promise<(typeof sendProcedureStep2)['_def']['_input_in']> {
    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        patientId: input.inviteeUserId,

        notifications: {
          agent: {
            groupId: input.groupId,

            patientId: input.inviteeUserId,
            groupName: groupName.text,
            targetName: input.inviteeUserName,

            // You invited ${targetName} to join the group.
          },

          target: {
            groupId: input.groupId,

            groupName: groupName.text,

            // Your were invited to join the group.
          },

          observers: {
            groupId: input.groupId,

            groupName: groupName.text,
            agentName: agentName.text,
            targetName: input.inviteeUserName,

            // ${agentName} invited ${targetName} to join the group.
          },
        },
      }),
    };
  }

  async function step3(
    _input: (typeof sendProcedureStep2)['_def']['_output_out'],
  ) {
    //
  }

  return promise;
}
