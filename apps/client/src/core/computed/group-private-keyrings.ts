import { cipherContext } from '@deeplib/misc';
import { createPrivateKeyring } from '@stdlib/crypto';
import { createSmartComputedDict } from '@stdlib/vue';
import { once } from 'lodash';
import type { ClientServices } from 'src/core/services';
import { mainLogger } from 'src/shared/utils/logger';

import type { createGroupInternalKeyrings } from './group-internal-keyrings';

const _moduleLogger = once(() => mainLogger.sub('groupPrivateKeyrings'));

export const createGroupPrivateKeyrings = (
  services: ClientServices,
  deps: {
    groupInternalKeyrings: ReturnType<typeof createGroupInternalKeyrings>;
  },
) =>
  createSmartComputedDict({
    get: async (groupId) => {
      if (groupId == null) {
        _moduleLogger().info('No valid group ID');

        return;
      }

      const [groupInternalKeyring, encryptedPrivateKeyring] = await Promise.all(
        [
          deps.groupInternalKeyrings(groupId).getAsync(),

          services.realtime.globalCtx.hgetAsync(
            'group',
            groupId,
            'encrypted-private-keyring',
          ),
        ],
      );

      if (groupInternalKeyring == null) {
        _moduleLogger().info(`${groupId}: No valid keyring found`);

        return;
      }

      if (!encryptedPrivateKeyring) {
        _moduleLogger().info(`${groupId}: No valid encrypted private key`);

        return;
      }

      try {
        return createPrivateKeyring(encryptedPrivateKeyring).unwrapSymmetric(
          groupInternalKeyring,
          {
            associatedData: cipherContext('GroupPrivateKeyring', { groupId }),
          },
        );
      } catch (error) {
        // Not unwrappable with our keys: it stays wrapped, and callers treat
        // a wrapped keyring as locked
      }
    },

    defaultValue: undefined,
  });
