import { DataLayer } from '@stdlib/crypto';
import { bytesToText, textToBytes } from '@stdlib/misc';
import { createSmartComputedDict } from '@stdlib/vue';
import type { PageTitleKind } from 'src/core/page-crypto';
import { decryptPageTitle, encryptPageTitle } from 'src/core/page-crypto';
import type { ClientServices } from 'src/core/services';
import { mainLogger } from 'src/shared/utils/logger';

import type { createPageGroupIds } from './page-group-id';
import type { createPageKeyrings } from './page-keyrings';

const _getLogger = mainLogger.sub('pageTitles.get');
const _setLogger = mainLogger.sub('pageTitles.set');

/** The two titles of a page: how it is named from the page itself, and from its parent. */
const KINDS = {
  absolute: { field: 'encrypted-absolute-title' },
  relative: { field: 'encrypted-relative-title' },
} as const;

export type { PageTitleKind };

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
    },
    string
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

      const groupPermanentDeletionDate =
        groupId == null
          ? undefined
          : services.realtime.globalCtx.hget(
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
          decryptPageTitle(pageKeyring, pageId, kind, encryptedTitle),
        );

        _getLogger.info(`${pageId}: ${title}`);

        return { text: title, status: 'success' };
      } catch {
        _getLogger.info(`${pageId}: Failed to decrypt page title`);

        return { text: '[Failed to decrypt]', status: 'success' };
      }
    },
    set: async (pageId, value: string) => {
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

      const encryptedTitle = encryptPageTitle(
        pageKeyring,
        pageId,
        kind,
        textToBytes(value),
      );

      services.realtime.hset('page', pageId, KINDS[kind].field, encryptedTitle);

      _setLogger.info(`${pageId}: ${value}`);
    },

    initialValue: { text: '[Unknown page]', status: 'unknown' },
  });
