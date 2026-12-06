import { createSymmetricKeyring, DataLayer } from '@stdlib/crypto';
import { splitStr } from '@stdlib/misc';
import { createSmartComputedDict } from '@stdlib/vue';
import type { ClientServices } from 'src/code/services';

import type { createGroupContentKeyrings } from './group-content-keyrings';

export const createPageKeyrings = (
  services: ClientServices,
  deps: { groupContentKeyrings: ReturnType<typeof createGroupContentKeyrings> },
) =>
  createSmartComputedDict({
    get: async (key) => {
      if (key == null) {
        return;
      }

      const [groupId, pageId] = splitStr(key, ':');

      // Get the page keyring

      const [groupContentKeyring, pageKeyringBytes] = await Promise.all([
        deps.groupContentKeyrings(groupId).getAsync(),

        services.realtime.globalCtx.hgetAsync(
          'page',
          pageId,
          'encrypted-symmetric-keyring',
        ),
      ]);

      if (pageKeyringBytes == null) {
        return;
      }

      let pageKeyring = createSymmetricKeyring(pageKeyringBytes);

      // Try unwrapping the page keyring

      if (
        groupContentKeyring?.topLayer === DataLayer.Raw &&
        pageKeyring?.topLayer === DataLayer.Symmetric
      ) {
        try {
          pageKeyring = pageKeyring.unwrapSymmetric(groupContentKeyring, {
            associatedData: {
              context: 'PageKeyring',
              pageId,
            },
          });
        } catch (error) {
          // Not unwrappable with our keys: it stays wrapped, and callers treat
          // a wrapped keyring as locked
        }
      }

      return pageKeyring;
    },

    defaultValue: undefined,
  });
