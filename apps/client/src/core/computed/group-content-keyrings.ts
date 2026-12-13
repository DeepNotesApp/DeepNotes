import { cipherContext } from '@deeplib/misc';
import { createSymmetricKeyring } from '@stdlib/crypto';
import { DataLayer } from '@stdlib/crypto';
import { createSmartComputedDict } from '@stdlib/vue';
import { once } from 'lodash';
import type { ClientServices } from 'src/core/services';
import { mainLogger } from 'src/shared/utils/logger';

import type { createGroupAccessKeyrings } from './group-access-keyrings';

const _moduleLogger = once(() => mainLogger.sub('groupContentKeyrings'));

export const createGroupContentKeyrings = (
  services: ClientServices,
  deps: { groupAccessKeyrings: ReturnType<typeof createGroupAccessKeyrings> },
) =>
  createSmartComputedDict({
    get: async (groupId) => {
      if (groupId == null) {
        _moduleLogger().info('No valid group ID');

        return;
      }

      // Read before the first `await`, so that entering it runs this again
      const passwordKey = services.groupPasswordKey(groupId);

      // Get keyring bytes

      const [groupContentKeyringBytes, accessKeyring] = await Promise.all([
        services.realtime.globalCtx.hgetAsync(
          'group',
          groupId,
          'encrypted-content-keyring',
        ),

        deps.groupAccessKeyrings(groupId).getAsync(),
      ]);

      if (groupContentKeyringBytes == null) {
        return;
      }

      // Get the keyring

      let groupContentKeyring = createSymmetricKeyring(
        groupContentKeyringBytes,
      );

      if (
        groupContentKeyring.topLayer === DataLayer.Symmetric &&
        accessKeyring?.topLayer === DataLayer.Raw
      ) {
        try {
          groupContentKeyring = groupContentKeyring.unwrapSymmetric(
            accessKeyring,
            {
              associatedData: cipherContext('GroupContentKeyring', { groupId }),
            },
          );
        } catch {
          // Not unwrappable with our keys: it stays wrapped, and callers treat
          // a wrapped keyring as locked
        }
      }

      // Then the password, of a group that has one

      if (
        groupContentKeyring.topLayer === DataLayer.Symmetric &&
        accessKeyring?.topLayer === DataLayer.Raw &&
        passwordKey != null
      ) {
        try {
          groupContentKeyring = groupContentKeyring.unwrapSymmetric(
            passwordKey,
            {
              associatedData: cipherContext(
                'GroupContentKeyringPasswordProtection',
                { groupId },
              ),
            },
          );
        } catch {
          // The password was changed: it is asked for again
        }
      }

      // Return the keyring

      _moduleLogger().info(`${groupId}: Successfully unwrapped keyring`);

      return groupContentKeyring;
    },

    defaultValue: undefined,
  });
