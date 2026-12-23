import { groupNames } from 'src/core/computed/graph';
import type { NotificationContent } from 'src/core/notification-content';

import type { NotificationInfo } from './notifications';

export async function getGroupInvitationAcceptedNotificationInfo({
  recipientType,

  groupId,

  agentName,
}: NotificationContent): Promise<NotificationInfo> {
  const groupName = await groupNames()(groupId).getAsync();

  if (recipientType === 'agent') {
    // The group's key may still be on its way, and its name cannot be read yet
    const name = groupName.status === 'success' ? ` ${groupName.text}` : '';

    return {
      message: `You have accepted the invitation to join the group${name}.`,
      type: 'positive',
    };
  } else if (recipientType === 'observer') {
    return {
      message: `${agentName} has accepted the invitation to join the group ${groupName.text}.`,
      type: 'positive',
    };
  } else {
    throw new Error(`Unknown recipient type: ${recipientType}`);
  }
}
