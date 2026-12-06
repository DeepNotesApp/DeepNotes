import { DataLayer } from '@stdlib/crypto';
import { bytesToText, textToBytes } from '@stdlib/misc';
import { createSmartComputedDict } from '@stdlib/vue';
import { mainLogger } from 'src/boot/logger.client';
import type { ClientServices } from 'src/code/services';

import type { createPageGroupIds } from './page-group-id';
import type { createPageKeyrings } from './page-keyrings';

const _getLogger = mainLogger.sub('pageTitles.get');
const _setLogger = mainLogger.sub('pageTitles.set');

/** The two titles of a page: how it is named from the page itself, and from its parent. */
const KINDS = {
  absolute: {
    field: 'encrypted-absolute-title',
    context: 'PageAbsoluteTitle',
  },
  relative: {
    field: 'encrypted-relative-title',
    context: 'PageRelativeTitle',
  },
} as const;

export type PageTitleKind = keyof typeof KINDS;

export const createPageTitles = (
  kind: PageTitleKind,
  services: ClientServices,
  deps: {
    pageGroupIds: ReturnType<typeof createPageGroupIds>;
    pageKeyrings: ReturnType<typeof createPageKeyrings>;
  },
) =>
  createSmartComputedDict<
    string,
    {
      text: string;
      status: 'unknown' | 'encrypted' | 'success';
    }
  >({
    get: (pageId) => {
      if (pageId == null) {
        _getLogger.info('No valid page ID');

        return { text: '[Unknown page]', status: 'unknown' };
      }

      const encryptedTitle = services.realtime.globalCtx.hget(
        'page',
        pageId,
        KINDS[kind].field,
      );

      const pagePermanentDeletionDate = services.realtime.globalCtx.hget(
        'page',
        pageId,
        'permanent-deletion-date',
      );

      const groupId = deps.pageGroupIds(pageId).get();

      const groupPermanentDeletionDate = services.realtime.globalCtx.hget(
        'group',
        groupId,
        'permanent-deletion-date',
      );

      if (encryptedTitle == null) {
        _getLogger.info(`${pageId}: No encrypted page title found`);

        return { text: `[Page ${pageId}]`, status: 'unknown' };
      }

      if (
        pagePermanentDeletionDate != null &&
        pagePermanentDeletionDate < new Date()
      ) {
        _getLogger.info(`${pageId}: Page is permanently deleted`);

        return { text: `[Page ${pageId}]`, status: 'unknown' };
      }

      if (groupId == null) {
        mainLogger.info(`${pageId}: No group ID found`);

        return { text: `[Page ${pageId}]`, status: 'unknown' };
      }

      if (
        groupPermanentDeletionDate != null &&
        groupPermanentDeletionDate < new Date()
      ) {
        _getLogger.info(`${pageId}: Group is permanently deleted`);

        return { text: `[Page ${pageId}]`, status: 'unknown' };
      }

      const pageKeyring = deps.pageKeyrings(`${groupId}:${pageId}`).get();

      if (pageKeyring?.topLayer !== DataLayer.Raw) {
        _getLogger.info(`${pageId}: No valid page keyring found`);

        return { text: '[Encrypted page]', status: 'encrypted' };
      }

      try {
        const title = bytesToText(
          pageKeyring.decrypt(encryptedTitle, {
            padding: true,
            associatedData: {
              context: KINDS[kind].context,
              pageId,
            },
          }),
        );

        _getLogger.info(`${pageId}: ${title}`);

        return { text: title, status: 'success' };
      } catch (error) {
        _getLogger.info(`${pageId}: Failed to decrypt page title`);

        return { text: '[Failed to decrypt]', status: 'success' };
      }
    },
    set: async (pageId, value: any) => {
      if (pageId == null) {
        _setLogger.info(`${pageId}: No valid page ID`);

        return;
      }

      const groupId = await services.realtime.globalCtx.hgetAsync(
        'page',
        pageId,
        'group-id',
      );

      if (groupId == null) {
        _setLogger.info(`${pageId}: No group ID found`);

        return;
      }

      const pageKeyring = await deps
        .pageKeyrings(`${groupId}:${pageId}`)
        .getAsync();

      if (pageKeyring == null) {
        _setLogger.info(`${pageId}: No valid page keyring found`);

        return;
      }

      const encryptedTitle = pageKeyring.encrypt(textToBytes(value), {
        padding: true,
        associatedData: {
          context: KINDS[kind].context,
          pageId,
        },
      });

      services.realtime.hset('page', pageId, KINDS[kind].field, encryptedTitle);

      _setLogger.info(`${pageId}: ${value}`);
    },

    initialValue: { text: '[Unknown page]', status: 'unknown' },
  });
