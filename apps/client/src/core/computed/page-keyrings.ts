import { createSymmetricKeyring, DataLayer } from '@stdlib/crypto';
import { splitStr } from '@stdlib/misc';
import { createSmartComputedDict } from '@stdlib/vue';
import { unsealPageKeyring, unwrapPageKeyring } from 'src/core/page-crypto';
import type { ClientServices } from 'src/core/services';

import type { createGroupContentKeyrings } from './group-content-keyrings';
import type { createGroupPrivateKeyrings } from './group-private-keyrings';

export const createPageKeyrings = (
  services: ClientServices,
  deps: {
    groupContentKeyrings: ReturnType<typeof createGroupContentKeyrings>;
    groupPrivateKeyrings: ReturnType<typeof createGroupPrivateKeyrings>;
  },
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
          pageKeyring = unwrapPageKeyring(
            pageKeyring,
            groupContentKeyring,
            pageId,
          );
        } catch {
          // Not unwrappable with our keys: it stays wrapped, and callers treat
          // a wrapped keyring as locked
        }
      } else if (pageKeyring.topLayer === DataLayer.Asymmetric) {
        // Asked for only here, as few pages need it. What is read after an
        // `await` is not tracked, and need not be: a rotation of the group's
        // keys also writes the page's keyring, which is
        const groupPrivateKeyring = await deps
          .groupPrivateKeyrings(groupId)
          .getAsync();

        if (groupPrivateKeyring != null) {
          try {
            pageKeyring = unsealPageKeyring(pageKeyring, groupPrivateKeyring);
          } catch {
            // As above
          }
        }
      }

      return pageKeyring;
    },

    defaultValue: undefined,
  });
