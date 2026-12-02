import { mainLogger } from '@stdlib/misc';
import { Cluster } from 'ioredis';
import { unpack } from 'msgpackr';

import { pageUpdatesInPostgres } from './data/page-updates';
import { getRedis } from './data/redis';
import {
  flushPageUpdatesThrottled,
  updateBufferPageIdsSet,
} from './update-flushing';

// Which pages have unsaved updates is only remembered in memory. After a restart
// or a crash, their updates would stay in Redis until someone edits the page
// again, so look for buffers that nobody is flushing.

const moduleLogger = mainLogger.sub('orphaned-updates.ts');

const KEY_PREFIX = 'page-update-buffer:{';

// Index of the oldest buffered update of each page at the previous scan
let previousOldestIndexes = new Map<string, number>();

/**
 * Schedules the flush of every buffer whose oldest update was already there at
 * the previous call. Newer buffers are left to the instance that is editing them.
 */
export async function recoverOrphanedPageUpdates() {
  if (pageUpdatesInPostgres()) {
    return;
  }

  const oldestIndexes = new Map<string, number>();
  const redis = getRedis();

  for (const node of redis instanceof Cluster
    ? redis.nodes('master')
    : [redis]) {
    for await (const keys of node.scanStream({
      match: `${KEY_PREFIX}*`,
      count: 1000,
    })) {
      for (const key of keys as string[]) {
        // Buffers that are set to expire belong to deleted pages
        if ((await redis.ttl(key)) >= 0) {
          continue;
        }

        const oldestUpdate = await redis.lindexBuffer(key, 0);

        if (oldestUpdate == null) {
          continue;
        }

        const pageId = key.slice(KEY_PREFIX.length, -1);
        const [oldestIndex] = unpack(oldestUpdate) as [number, string];

        if (previousOldestIndexes.get(pageId) === oldestIndex) {
          moduleLogger.info(`[${pageId}] Recovering unsaved page updates`);

          updateBufferPageIdsSet.add(pageId);
        }

        oldestIndexes.set(pageId, oldestIndex);
      }
    }
  }

  previousOldestIndexes = oldestIndexes;

  if (updateBufferPageIdsSet.size > 0) {
    void flushPageUpdatesThrottled();
  }
}

export function startOrphanedUpdateRecovery(interval = 60 * 1000) {
  const scan = async () => {
    try {
      await recoverOrphanedPageUpdates();
    } catch (error) {
      moduleLogger.error('Recovery error: %o', error);
    }

    setTimeout(scan, interval);
  };

  void scan();
}
