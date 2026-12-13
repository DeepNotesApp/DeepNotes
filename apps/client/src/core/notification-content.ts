import type { DeepNotesNotification } from '@deeplib/misc';
import { cipherContext } from '@deeplib/misc';
import { wrapSymmetricKey } from '@stdlib/crypto';
import { unpack } from 'msgpackr';
import { z } from 'src/shared/utils/zod';

/** A name that is missing or not a text reads as unknown. */
const name = z.string().catch('?');

/**
 * What a notification says. Another user's browser wrote it, and old ones stay
 * stored, so only what every notification has is required.
 */
export const notificationContentSchema = z.object({
  recipientType: z.enum(['agent', 'target', 'observer']),

  groupId: z.string(),

  /** Who did it, and to whom, when the reader may act on them. */
  agentId: z.string().optional().catch(undefined),
  patientId: z.string().optional().catch(undefined),

  groupName: name,
  agentName: name,
  targetName: name,
  roleName: name,

  /** Whether a member was removed, rather than having left. */
  removed: z.boolean().catch(false),
});

export type NotificationContent = z.infer<typeof notificationContentSchema>;

/** What a sender writes for one recipient. */
export type NotificationFields = { groupId: string } & Partial<
  Omit<NotificationContent, 'recipientType' | 'groupId'>
>;

export function openNotification(
  notification: Pick<
    DeepNotesNotification,
    'encryptedSymmetricKey' | 'encryptedContent'
  >,
  /** Opens a key sealed for this user. */
  decryptKey: (sealed: Uint8Array) => Uint8Array,
): NotificationContent {
  const symmetricKey = wrapSymmetricKey(
    decryptKey(notification.encryptedSymmetricKey),
  );

  return notificationContentSchema.parse(
    unpack(
      symmetricKey.decrypt(notification.encryptedContent, {
        padding: true,
        associatedData: cipherContext('UserNotificationContent'),
      }),
    ),
  );
}
