import { hget } from '@deeplib/data/src/universal';
import { createKeyring } from '@stdlib/crypto';
import { bytesToText, splitStr, textToBytes } from '@stdlib/misc';
import { createSmartComputedDict } from '@stdlib/vue';
import { selfUserEmail } from 'src/core/self-user-name';
import type { ClientServices } from 'src/core/services';
import { mainLogger } from 'src/shared/utils/logger';

import type { createGroupPrivateKeyrings } from './group-private-keyrings';

const _getLogger = mainLogger.sub('groupMemberNames.get');
const _setLogger = mainLogger.sub('groupMemberNames.set');

export const createGroupMemberNames = (
  services: ClientServices,
  deps: { groupPrivateKeyrings: ReturnType<typeof createGroupPrivateKeyrings> },
) =>
  createSmartComputedDict<
    string,
    {
      text: string;
      status: 'unknown' | 'encrypted' | 'success';
    },
    string
  >({
    get: async (key) => {
      if (key == null) {
        _getLogger.info('No valid key');

        return { text: '[Unknown user]', status: 'unknown' };
      }

      const groupId = splitStr(key, ':', 2)[0];

      if (groupId === services.personalGroupId) {
        // The personal group has no display names: identify by email.
        const userEmail = await selfUserEmail().getAsync();

        return { text: userEmail, status: 'success' };
      }

      const [privateKeyring, encryptedName] = await Promise.all([
        deps.groupPrivateKeyrings(groupId).getAsync(),

        services.realtime.globalCtx.mhgetCoalesceAsync([
          hget('group-member', key, 'encrypted-name'),
          hget('group-join-invitation', key, 'encrypted-name'),
          hget('group-join-request', key, 'encrypted-name'),
        ]),
      ]);

      if (!encryptedName?.length) {
        _getLogger.info(`${key}: No encrypted display name`);

        return { text: '[Unknown user]', status: 'unknown' };
      }

      if (groupId == null) {
        mainLogger.info(`${key}: No group ID found`);

        return { text: '[Encrypted name]', status: 'encrypted' };
      }

      if (privateKeyring == null) {
        _getLogger.info(`${key}: No group private key found`);

        return { text: '[Encrypted name]', status: 'encrypted' };
      }

      try {
        const result = bytesToText(
          privateKeyring.decrypt(encryptedName, { padding: true }),
        );

        _getLogger.info(`${key}: ${result}`);

        return { text: result, status: 'success' };
      } catch (error) {
        _getLogger.info(`${key}: Failed to decrypt page title`);

        return { text: '[Encrypted name]', status: 'success' };
      }
    },
    set: async (key, value: string) => {
      if (key == null) {
        _setLogger.info(`${key}: No valid key`);

        return;
      }

      const groupId = splitStr(key, ':', 2)[0];

      const publicKeyring = createKeyring(
        await services.realtime.globalCtx.hgetAsync(
          'group',
          groupId,
          'public-keyring',
        ),
      );

      if (publicKeyring == null) {
        _setLogger.info(`${key}: No valid public key found`);

        return;
      }

      const encryptedName = services.keyPair.encrypt(
        textToBytes(value),
        publicKeyring,
        { padding: true },
      );

      services.realtime.hset(
        'group-member',
        key,
        'encrypted-name',
        encryptedName,
      );

      _setLogger.info(`${key}: ${value}`);
    },

    initialValue: { text: '[Unknown user]', status: 'unknown' },
  });
