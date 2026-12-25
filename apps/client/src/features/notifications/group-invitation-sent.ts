import type { NotificationContent } from 'src/core/notification-content';
import { rejectJoinInvitation } from 'src/features/groups/api/join-invitations/reject';
import AcceptInvitationDialog from 'src/features/groups/my-groups/AcceptInvitationDialog.vue';
import type { Pages } from 'src/features/pages/pages';
import { confirmDialog, openDialog } from 'src/shared/ui/dialog';
import { handleError } from 'src/shared/utils/misc';

import type { NotificationInfo } from './notifications';

export async function getGroupInvitationSentNotificationInfo(
  {
    recipientType,

    groupId,

    groupName,
    agentName,
    targetName,
  }: NotificationContent,
  pages: Pages,
): Promise<NotificationInfo> {
  if (recipientType === 'agent') {
    return {
      message: `You invited ${targetName} to join the group ${groupName}.`,
      type: 'positive',
    };
  } else if (recipientType === 'target') {
    return {
      message: `You were invited to join the group ${groupName}.`,

      actions: [
        {
          label: 'Go to group',

          handler: () => pages.goToGroup(groupId),
        },

        {
          label: 'Reject',

          tone: 'negative',

          handler: async () => {
            try {
              await confirmDialog({
                title: 'Reject join invitation',
                message: 'Are you sure you want to reject the join invitation?',
                confirm: 'Reject',
              });

              await rejectJoinInvitation({ groupId });
            } catch (error) {
              handleError(error);
            }
          },
        },

        {
          label: 'Accept',

          tone: 'positive',

          handler: () =>
            openDialog(AcceptInvitationDialog, {
              groupIds: [groupId],
            }).onOk(async () => {
              const mainPageId = await pages.env.services.realtime.hget(
                'group',
                groupId,
                'main-page-id',
              );

              await pages.goToPage(mainPageId, {
                fromParent: true,
              });
            }),
        },
      ],
    };
  } else if (recipientType === 'observer') {
    return {
      message: `${agentName} invited ${targetName} to join the group ${groupName}.`,
      type: 'positive',
    };
  } else {
    throw new Error(`Unknown recipient type: ${recipientType}`);
  }
}
