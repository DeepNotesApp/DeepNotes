import type { DeepNotesNotification } from '@deeplib/misc';
import { openNotification } from 'src/core/notification-content';
import type { Pages } from 'src/features/pages/pages';
import { mainLogger } from 'src/shared/utils/logger';

import type { NotificationInfo } from './notifications';
import { getNotificationInfo } from './notifications';

const logger = mainLogger.sub('receiveNotification');

/** What receiving a notification needs from the app. */
export interface NotificationEnv {
  /** Opens a key sealed for this user. */
  decryptKey: (sealed: Uint8Array) => Uint8Array;

  /** Remembers a notification, newest first. */
  addToList: (notification: DeepNotesNotification) => void;

  /** Remembers that a user belongs to a group. */
  addGroupUser: (groupId: string, userId: string) => void;

  pages: () => Pages;

  show: (info: NotificationInfo) => void;
}

/** What to do with a notification the server just delivered. */
export async function receiveNotification(
  notification: DeepNotesNotification,
  env: NotificationEnv,
) {
  env.addToList(notification);

  const content = openNotification(notification, env.decryptKey);

  logger.info('notification: %o', notification);
  logger.info('content: %o', content);

  for (const userId of [content.agentId, content.patientId]) {
    if (userId != null) {
      env.addGroupUser(content.groupId, userId);
    }
  }

  env.show(await getNotificationInfo(notification, content, env.pages()));
}
