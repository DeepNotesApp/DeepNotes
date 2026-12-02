import { PageUpdateModel } from '@deeplib/db';

/**
 * PAGE_UPDATES_BACKEND=postgres stores each update in the database right away,
 * instead of buffering it in Redis and saving it a few seconds later. It needs
 * no Redis for page updates, at the price of one database write per update.
 */
export function pageUpdatesInPostgres() {
  return process.env.PAGE_UPDATES_BACKEND === 'postgres';
}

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
      const knex = PageUpdateModel.knex();

      const { rows } = await knex.raw(
        `INSERT INTO page_updates (page_id, index, encrypted_data)
         SELECT ?, COALESCE(MAX(index), 0) + 1, ?
         FROM page_updates WHERE page_id = ?
         RETURNING index`,
        [pageId, Buffer.from(encryptedData), pageId],
      );

      return parseInt(rows[0].index);
    } catch (error: any) {
      if (error?.code !== UNIQUE_VIOLATION || attempt >= 20) {
        throw error;
      }
    }
  }
}
