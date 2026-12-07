import { createRedisInstance, dataHashes } from '@deeplib/data';
import { PageUpdateModel } from '@deeplib/db';
import { DataAbstraction } from '@stdlib/data';
import { once } from 'lodash';

/**
 * No Redis and no pub/sub: a page lives in one Durable Object. It holds no
 * connection of its own: the database is the Knex of the room that is running
 * (see @deeplib/workers/knex).
 */
export const dataAbstraction = once(() => {
  // Never connects: every Redis-backed feature is switched off in wrangler.jsonc
  const redis = createRedisInstance();

  return new DataAbstraction(dataHashes, redis, {
    publish: async () => undefined,
    subscribe: async () => undefined,
    unsubscribe: async () => undefined,
    on: () => undefined,
    off: () => undefined,
  });
});

const UNIQUE_VIOLATION = '23505';

/**
 * Stores an update under the next free index of the page and returns it.
 * Servers racing for the same index are told apart by the primary key: the
 * loser tries the next one.
 */
export async function insertPageUpdate(
  pageId: string,
  encryptedData: Uint8Array,
): Promise<number> {
  for (let attempt = 0; ; attempt++) {
    try {
      const { rows } = await PageUpdateModel.knex().raw(
        `INSERT INTO page_updates (page_id, index, encrypted_data)
         SELECT ?, COALESCE(MAX(index), 0) + 1, ?
         FROM page_updates WHERE page_id = ?
         RETURNING index`,
        [pageId, Buffer.from(encryptedData), pageId],
      );

      return parseInt(rows[0].index);
    } catch (error) {
      const { code } = (error ?? {}) as { code?: unknown };

      if (code !== UNIQUE_VIOLATION || attempt >= 20) {
        throw error;
      }
    }
  }
}
