import { bytesToText, splitStr } from '@stdlib/misc';
import { createSmartComputedDict } from '@stdlib/vue';
import type { ClientServices } from 'src/core/services';
import { mainLogger } from 'src/shared/utils/logger';

import type { createGroupPrivateKeyrings } from './group-private-keyrings';

export type JoinName = {
  text: string;
  status: 'unknown' | 'encrypted' | 'success';
};

const UNKNOWN: JoinName = { text: '[Unknown user]', status: 'unknown' };
const ENCRYPTED: JoinName = { text: '[Encrypted name]', status: 'encrypted' };

/**
 * The display name someone gave when they were invited to a group, or asked to
 * join it. The same two cases for both: the name is for the group's admins
 * (decrypted with the group's private keyring), or it is the user's own copy
 * (decrypted with their keys: how, is the one thing that differs).
 */
export function createJoinNames(
  services: ClientServices,
  deps: { groupPrivateKeyrings: ReturnType<typeof createGroupPrivateKeyrings> },
  options: {
    /** The data hash with the names, keyed by `groupId:userId` */
    hash: 'group-join-invitation' | 'group-join-request';
    /** Decrypts the user's own copy of their name */
    decryptOwn: (
      encryptedName: Uint8Array,
      ids: { groupId: string; userId: string },
    ) => Uint8Array;
    logName: string;
  },
) {
  const logger = mainLogger.sub(`${options.logName}.get`);

  return createSmartComputedDict<string, JoinName>({
    get: async (key) => {
      if (key == null) {
        logger.info('No valid key');

        return UNKNOWN;
      }

      const [groupId, userId] = splitStr(key, ':', 2);

      const isSelf = userId === services.userId;

      const [groupPrivateKeyring, encryptedName] = await Promise.all([
        deps.groupPrivateKeyrings(groupId).getAsync(),

        services.realtime.globalCtx.hgetAsync(
          options.hash,
          key,
          isSelf ? 'encrypted-name-for-user' : 'encrypted-name',
        ),
      ]);

      if (encryptedName == null) {
        logger.info(`${key}: No encrypted display name`);

        return UNKNOWN;
      }

      if (groupId == null) {
        logger.info(`${key}: No group ID found`);

        return ENCRYPTED;
      }

      try {
        let bytes: Uint8Array;

        if (isSelf) {
          bytes = options.decryptOwn(encryptedName, { groupId, userId });
        } else {
          if (groupPrivateKeyring == null) {
            logger.info(`${key}: No group private key found`);

            return ENCRYPTED;
          }

          bytes = groupPrivateKeyring.decrypt(encryptedName, { padding: true });
        }

        const text = bytesToText(bytes);

        logger.info(`${key}: ${text}`);

        return { text, status: 'success' };
      } catch (error) {
        logger.info(`${key}: Failed to decrypt the display name`);

        return ENCRYPTED;
      }
    },

    initialValue: UNKNOWN,
  });
}
