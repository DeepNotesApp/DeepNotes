import { cipherContext } from '@deeplib/misc';
import { createKeyring } from '@stdlib/crypto';
import { wrapSymmetricKey } from '@stdlib/crypto';
import { objEntries, objFromEntries } from '@stdlib/misc';
import { pack } from 'msgpackr';
import { clientServices } from 'src/core/services';
import { authStore } from 'src/core/stores';

import type { NotificationFields } from './notification-content';

const services = clientServices();

export async function createNotifications(input: {
  recipients: Record<string, { publicKeyring: Uint8Array }>;

  patientId?: string;

  notifications: {
    agent?: NotificationFields;
    target?: NotificationFields;
    observers?: NotificationFields;
  };
}): Promise<
  {
    recipients: Record<string, { encryptedSymmetricKey: Uint8Array }>;
    encryptedContent: Uint8Array;
  }[]
> {
  const agentId = authStore().userId;

  const agentSymmetricKey = wrapSymmetricKey();
  const targetSymmetricKey = wrapSymmetricKey();
  const observersSymmetricKey = wrapSymmetricKey();

  return [
    // Agent

    ...(input.notifications.agent != null
      ? [
          {
            recipients: {
              [agentId]: {
                encryptedSymmetricKey: services.keyPair.encrypt(
                  agentSymmetricKey.value,
                  services.keyPair.publicKey,
                ),
              },
            },

            encryptedContent: agentSymmetricKey.encrypt(
              pack({
                ...input.notifications.agent,

                recipientType: 'agent',
              }),
              {
                padding: true,
                associatedData: cipherContext('UserNotificationContent'),
              },
            ),
          },
        ]
      : []),

    // Target

    ...(input.notifications.target != null &&
    input.patientId != null &&
    input.recipients[input.patientId] != null
      ? [
          {
            recipients: {
              [input.patientId]: {
                encryptedSymmetricKey: services.keyPair.encrypt(
                  targetSymmetricKey.value,
                  createKeyring(
                    input.recipients[input.patientId].publicKeyring,
                  ),
                ),
              },
            },

            encryptedContent: targetSymmetricKey.encrypt(
              pack({
                ...input.notifications.target,

                recipientType: 'target',
              }),
              {
                padding: true,
                associatedData: cipherContext('UserNotificationContent'),
              },
            ),
          },
        ]
      : []),

    // Others

    ...(input.notifications.observers != null
      ? [
          {
            recipients: objFromEntries(
              objEntries(input.recipients)
                .filter(
                  ([recipientUserId]) =>
                    recipientUserId !== agentId &&
                    recipientUserId !== input.patientId,
                )
                .map(([recipientUserId, { publicKeyring }]) => [
                  recipientUserId,
                  {
                    encryptedSymmetricKey: services.keyPair.encrypt(
                      observersSymmetricKey.value,
                      createKeyring(publicKeyring),
                    ),
                  },
                ]),
            ),

            encryptedContent: observersSymmetricKey.encrypt(
              pack({
                ...input.notifications.observers,

                recipientType: 'observer',
              }),
              {
                padding: true,
                associatedData: cipherContext('UserNotificationContent'),
              },
            ),
          },
        ]
      : []),
  ];
}
