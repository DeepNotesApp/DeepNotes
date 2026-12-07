import type { NotificationContent } from 'src/core/notification-content';
import { rejectJoinInvitation } from 'src/features/groups/api/join-invitations/reject';
import AcceptInvitationDialog from 'src/features/groups/my-groups/AcceptInvitationDialog.vue';
import type { Pages } from 'src/features/pages/pages';
import { $quasar } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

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
      message: `Your were invited to join the group ${groupName}.`,

      actions: [
        {
          label: 'Go to group',

          color: 'primary',

          handler: () => pages.goToGroup(groupId),
        },

        {
          label: 'Reject',

          color: 'red',

          handler: async () => {
            try {
              await asyncDialog({
                title: 'Reject join invitation',
                message: 'Are you sure you want to reject the join invitation?',

                focus: 'cancel',

                cancel: { label: 'No', flat: true, color: 'primary' },
                ok: { label: 'Yes', flat: true, color: 'negative' },
              });

              await rejectJoinInvitation({ groupId });
            } catch (error) {
              handleError(error);
            }
          },
        },

        {
          label: 'Accept',

          color: 'green',

          handler: () =>
            $quasar()
              .dialog({
                component: AcceptInvitationDialog,

                componentProps: {
                  groupIds: [groupId],
                },
              })
              .onOk(async () => {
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
