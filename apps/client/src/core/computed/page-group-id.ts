import { createSmartComputedDict } from '@stdlib/vue';
import type { ClientServices } from 'src/core/services';

export const createPageGroupIds = (services: ClientServices) =>
  createSmartComputedDict({
    get: async (pageId) => {
      if (pageId == null) {
        return;
      }

      const groupId = await services.realtime.globalCtx.hgetAsync(
        'page',
        pageId,
        'group-id',
      );

      return groupId;
    },

    defaultValue: undefined,
  });
