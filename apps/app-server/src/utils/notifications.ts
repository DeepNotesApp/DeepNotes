import type { AppDataAbstraction } from '@deeplib/data';
import { NotificationModel, UserNotificationModel } from '@deeplib/db';
import type {
  DeepNotesNotification,
  DeepNotesNotificationType,
} from '@deeplib/misc';
import { objEntries, objFromEntries } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { pack } from 'msgpackr';
import { bigintToNumber } from 'src/utils/bigint';
import { valueBytes } from 'src/utils/zod-bytes';
import { arrayOf, recordOf } from 'src/utils/zod-collections';
import { z } from 'zod';

export const notificationRequestSchema = z.object({
  recipients: recordOf(z.object({ encryptedSymmetricKey: valueBytes() })),

  encryptedContent: valueBytes(),
});
export const notificationsRequestSchema = z.object({
  notifications: arrayOf(notificationRequestSchema),
});

export const notificationsResponseSchema = z.object({
  notificationRecipients: recordOf(
    z.object({
      publicKeyring: valueBytes(),
    }),
  ),
});
export type NotificationsResponse = z.infer<typeof notificationsResponseSchema>;

/**
 * What a flow that notifies shares between its steps: who it may notify. The
 * server decides it in the first step; the browser only encrypts for them.
 */
export interface NotificationFlowState {
  recipients?: Set<string>;
}

/** The first step's answer: the people the second step's messages are for */
export function answerWithRecipients(
  ctx: { userId: string },
  state: NotificationFlowState,
  users: { userId: string; publicKeyring: Uint8Array }[],
): NotificationsResponse {
  // Whoever acts is told too, member or not (when leaving, say)
  state.recipients = new Set([
    ctx.userId,
    ...users.map(({ userId }) => userId),
  ]);

  return {
    notificationRecipients: objFromEntries(
      users.map(({ userId, publicKeyring }) => [userId, { publicKeyring }]),
    ),
  };
}

/** One message each for who acted, who it was about, and everyone else */
const MAX_NOTIFICATIONS_PER_ACTION = 3;

/** The second step: stores what the browser encrypted for those people */
export async function notifyFlowRecipients(
  ctx: { dataAbstraction: AppDataAbstraction },
  state: NotificationFlowState,
  type: DeepNotesNotificationType,
  notifications: z.infer<typeof notificationRequestSchema>[],
) {
  const allowed = state.recipients;

  if (
    allowed == null ||
    notifications.length > MAX_NOTIFICATIONS_PER_ACTION ||
    notifications.some(({ recipients }) =>
      Object.keys(recipients).some((userId) => !allowed.has(userId)),
    )
  ) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Invalid notification recipients.',
    });
  }

  await notifyUsers(
    ctx.dataAbstraction,
    notifications
      // Nobody else to tell: there is nothing to store
      .filter(({ recipients }) => Object.keys(recipients).length > 0)
      .map(({ recipients, encryptedContent }) => ({
        type,
        recipients,
        encryptedContent,
      })),
  );
}

export async function notifyUsers(
  dataAbstraction: AppDataAbstraction,
  notifications: {
    type: DeepNotesNotificationType;

    recipients: Record<string, { encryptedSymmetricKey: Uint8Array }>;

    encryptedContent: Uint8Array;
  }[],
) {
  await dataAbstraction.transaction(async (dtrx) => {
    const { trx } = dtrx;
    const dateTime = new Date();

    await Promise.all(
      notifications.map(async ({ recipients, type, encryptedContent }) => {
        const notificationId = bigintToNumber(
          (
            await NotificationModel.query(trx)
              .insert({
                type,

                encrypted_content: encryptedContent,

                datetime: dateTime,
              })
              .returning('id')
          ).id,
        );

        await Promise.all(
          objEntries(recipients).map(
            async ([userId, { encryptedSymmetricKey }]) => {
              await UserNotificationModel.query(trx).insert({
                user_id: userId,
                notification_id: notificationId,

                encrypted_symmetric_key: encryptedSymmetricKey,
              });

              const message = pack({
                id: notificationId,

                type,

                encryptedSymmetricKey: encryptedSymmetricKey,
                encryptedContent: encryptedContent,

                dateTime,
              } as DeepNotesNotification);

              // Told once there is something to be told about
              dataAbstraction.addToTransaction(dtrx, () =>
                dataAbstraction.pubsub.publish(
                  `user-notification:${userId}`,
                  message,
                ),
              );
            },
          ),
        );
      }),
    );
  });
}
