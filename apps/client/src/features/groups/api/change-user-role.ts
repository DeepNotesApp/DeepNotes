import type { GroupRoleID } from '@deeplib/misc';
import { rolesMap } from '@deeplib/misc';
import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  changeUserRoleStep1,
  changeUserRoleStep1Input,
  changeUserRoleStep2,
  changeUserRoleStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/change-user-role';
import { groupMemberNames } from 'src/core/computed/graph';
import { groupNames } from 'src/core/computed/graph';
import { createNotifications } from 'src/core/notification-crypto';
import { authStore } from 'src/core/stores';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

export async function changeUserRole(input: {
  groupId: string;
  patientId: string;
  role: GroupRoleID;
}) {
  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.changeUserRole`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof changeUserRoleStep1Input>> {
    return {
      groupId: input.groupId,
      patientId: input.patientId,
      requestedRole: input.role,
    };
  }

  async function step2(
    input_: StepOutput<typeof changeUserRoleStep1>,
  ): Promise<StepInput<typeof changeUserRoleStep2Input>> {
    const agentId = authStore().userId;
    const roleName = rolesMap()[input.role].name;

    const [groupName, agentName, targetName] = await Promise.all([
      groupNames()(input.groupId).getAsync(),

      groupMemberNames()(`${input.groupId}:${agentId}`).getAsync(),
      groupMemberNames()(`${input.groupId}:${input.patientId}`).getAsync(),
    ]);

    return {
      notifications: await createNotifications({
        recipients: input_.notificationRecipients,

        patientId: input.patientId,

        notifications: {
          agent: {
            groupId: input.groupId,

            groupName: groupName.text,
            targetName: targetName.text,
            roleName,

            // You changed the role of ${targetName} to ${roleName}.
          },

          target: {
            groupId: input.groupId,

            groupName: groupName.text,
            roleName,

            // Your role was changed to ${roleName}.
          },

          observers: {
            groupId: input.groupId,

            groupName: groupName.text,
            agentName: agentName.text,
            targetName: targetName.text,
            roleName,

            // ${agentName} changed the role of ${targetName} to ${roleName}.
          },
        },
      }),
    };
  }

  async function step3(_input: StepOutput<typeof changeUserRoleStep2>) {
    //
  }

  return promise;
}
