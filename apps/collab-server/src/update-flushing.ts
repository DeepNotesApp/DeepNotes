import { PageUpdateModel } from '@deeplib/db';
import { base64ToBytes } from '@stdlib/base64';
import { mainLogger } from '@stdlib/misc';
import { throttle } from 'lodash';
import { unpack } from 'msgpackr';

import { getRedis } from './data/redis';
import { flushPageUpdateBuffer } from './data/redis/flush-page-update-buffer';

const moduleLogger = mainLogger.sub('update-flushing.ts');

// How long the buffer of a page that no longer exists is kept
const MISSING_PAGE_BUFFER_TTL = 7 * 24 * 60 * 60;

export const updateBufferPageIdsSet = new Set<string>();

export async function flushPageUpdates() {
  const pageIds = Array.from(updateBufferPageIdsSet);
  updateBufferPageIdsSet.clear();

  let numFlushedUpdates = 0;

  // One page at a time, so that a failing page doesn't hold back the others

  for (const pageId of pageIds) {
    try {
      numFlushedUpdates += await _flushPage(pageId);
    } catch (error: any) {
      if ((error?.nativeError?.code ?? error?.code) === '23503') {
        // Foreign key violation: the page was deleted

        await _expireBuffer(pageId);

        moduleLogger.warn(
          `[${pageId}] Discarding updates of a page that no longer exists`,
        );
      } else {
        // Try again later

        updateBufferPageIdsSet.add(pageId);

        moduleLogger.error(`[${pageId}] Page update flushing error: %o`, error);
      }
    }
  }

  if (numFlushedUpdates > 0) {
    moduleLogger.info(`Flushed ${numFlushedUpdates} updates`);
  }
}

async function _flushPage(pageId: string) {
  // Load buffered page updates

  const msgpackPageUpdates = await getRedis().lrangeBuffer(
    `page-update-buffer:{${pageId}}`,
    0,
    -1,
  );

  if (msgpackPageUpdates.length === 0) {
    return 0;
  }

  // Prepare page updates

  const pageUpdateModels = msgpackPageUpdates.map((msgpackPageUpdate) => {
    const [updateIndex, encryptedDataBase64] = unpack(msgpackPageUpdate) as [
      number,
      string,
    ];

    return {
      page_id: pageId,
      index: updateIndex,
      encrypted_data: base64ToBytes(encryptedDataBase64),
    };
  });

  // Insert page updates into database

  await PageUpdateModel.query()
    .insert(pageUpdateModels)
    .onConflict(['page_id', 'index'])
    .ignore();

  // Trim page update buffer

  await flushPageUpdateBuffer(pageId, pageUpdateModels.at(-1)!.index);

  return pageUpdateModels.length;
}

async function _expireBuffer(pageId: string) {
  const key = `page-update-buffer:{${pageId}}`;

  // Don't postpone an expiration that is already set
  if ((await getRedis().ttl(key)) === -1) {
    await getRedis().expire(key, MISSING_PAGE_BUFFER_TTL);
  }
}

export const flushPageUpdatesThrottled = throttle(
  async () => {
    try {
      await flushPageUpdates();
    } catch (error) {
      moduleLogger.error('Page update flushing error: %o', error);
    }

    if (updateBufferPageIdsSet.size > 0) {
      void flushPageUpdatesThrottled();
    }
  },
  5000,
  { leading: false },
);
