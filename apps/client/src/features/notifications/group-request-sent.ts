import { groupNames } from 'src/core/computed/graph';
import type { NotificationContent } from 'src/core/notification-content';
import { rejectJoinRequest } from 'src/features/groups/api/join-requests/reject';
import GroupSettingsDialog from 'src/features/groups/settings/GroupSettingsDialog.vue';
import AcceptRequestDialog from 'src/features/groups/settings/RequestsTab/AcceptRequestDialog.vue';
import type { Pages } from 'src/features/pages/pages';
import { $quasar } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

import type { NotificationInfo } from './notifications';

export async function getGroupRequestSentNotificationInfo(
  {
    recipientType,

    groupId,

    agentId,
    agentName,
  }: NotificationContent,
  pages: Pages,
): Promise<NotificationInfo> {
  const groupName = await groupNames()(groupId).getAsync();

  if (recipientType === 'agent') {
    return {
      message: `You have sent a request to join the group ${groupName.text}.`,
      type: 'positive',
    };
  } else if (recipientType === 'observer') {
    return {
      message: `${agentName} has sent a request to join the group ${groupName.text}.`,

      actions: [
        {
          label: 'Go to settings',

          color: 'primary',

          handler: async () => {
            await pages.goToGroup(groupId);

            $quasar().dialog({
              component: GroupSettingsDialog,

              componentProps: {
                groupId,
                initialTab: 'Join requests',
              },
            });
          },
        },

        // Answering the request needs to know whose it is
        ...(agentId == null
          ? []
          : [
              {
                label: 'Reject',

                color: 'red',

                handler: async () => {
                  try {
                    await asyncDialog({
                      title: 'Reject join request',
                      message:
                        'Are you sure you want to reject the join request?',

                      focus: 'cancel',

                      cancel: { label: 'No', flat: true, color: 'primary' },
                      ok: { label: 'Yes', flat: true, color: 'negative' },
                    });

                    await rejectJoinRequest({
                      groupId,
                      patientId: agentId,
                    });
                  } catch (error) {
                    handleError(error);
                  }
                },
              },

              {
                label: 'Accept',

                color: 'green',

                handler: () =>
                  $quasar().dialog({
                    component: AcceptRequestDialog,

                    componentProps: {
                      groupId,
                      userIds: [agentId],
                    },
                  }),
              },
            ]),
      ],
    };
  } else {
    throw new Error(`Unknown recipient type: ${recipientType}`);
  }
}
