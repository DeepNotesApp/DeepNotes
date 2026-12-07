import { hget } from '@deeplib/data/src/universal';
import { createSymmetricKeyring, DataLayer } from '@stdlib/crypto';
import { createSmartComputedDict } from '@stdlib/vue';
import { once } from 'lodash';
import type { ClientServices } from 'src/core/services';
import { mainLogger } from 'src/shared/utils/logger';

const _moduleLogger = once(() => mainLogger.sub('groupAccessKeyrings'));

export const createGroupAccessKeyrings = (services: ClientServices) =>
  createSmartComputedDict({
    get: async (groupId) => {
      if (groupId == null) {
        _moduleLogger().info('No valid group ID');

        return;
      }

      // Get keyring bytes

      const accessKeyringBytes =
        await services.realtime.globalCtx.mhgetCoalesceAsync([
          hget(
            'group-member',
            `${groupId}:${services.userId}`,
            'encrypted-access-keyring',
          ),
          hget('group', groupId, 'access-keyring'),
        ]);

      if (accessKeyringBytes == null) {
        return;
      }

      // Get the keyring

      let accessKeyring = createSymmetricKeyring(accessKeyringBytes);

      if (accessKeyring.topLayer === DataLayer.Asymmetric) {
        try {
          accessKeyring = accessKeyring.unwrapAsymmetric(
            services.keyPair.privateKey,
          );
        } catch (error) {
          // Not unwrappable with our keys: it stays wrapped, and callers treat
          // a wrapped keyring as locked
        }
      }

      // Return the keyring

      _moduleLogger().info(`${groupId}: Successfully unwrapped keyring`);

      return accessKeyring;
    },

    defaultValue: undefined,
  });
