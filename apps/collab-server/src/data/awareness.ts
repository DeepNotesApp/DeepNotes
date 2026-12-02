import { PageUpdateModel } from '@deeplib/db';
import { createHash } from 'crypto';

import { getRedis } from './redis';

const AWARENESS_TTL_SECONDS = 30;

/**
 * Who is currently on a page (cursors and names), kept for a short while so
 * that someone joining can see them. `AWARENESS_BACKEND=postgres` keeps it in
 * a table instead of Redis.
 */
export interface AwarenessStore {
  add(pageId: string, updates: Uint8Array[]): Promise<void>;
  list(pageId: string): Promise<Uint8Array[]>;
}

const redisAwareness: AwarenessStore = {
  async add(pageId, updates) {
    const key = `page-awareness-buffer:{${pageId}}`;
    const expirationDate = Date.now() + AWARENESS_TTL_SECONDS * 1000;

    await Promise.all([
      ...updates.map((update) =>
        getRedis().zadd(key, expirationDate, Buffer.from(update)),
      ),

      // Remove expired awareness updates
      getRedis().zremrangebyscore(key, 0, Date.now()),

      // Reset expiration for the whole buffer
      getRedis().expire(key, AWARENESS_TTL_SECONDS),
    ]);
  },

  async list(pageId) {
    return await getRedis().zrangebyscoreBuffer(
      `page-awareness-buffer:{${pageId}}`,
      Date.now(),
      '+inf',
    );
  },
};

let tableReady: Promise<unknown> | undefined;

function ensureTable() {
  return (tableReady ??= PageUpdateModel.knex()
    .raw(
      `CREATE UNLOGGED TABLE IF NOT EXISTS page_awareness (
         page_id text NOT NULL,
         update_hash text NOT NULL,
         data bytea NOT NULL,
         expires_at timestamptz NOT NULL,
         PRIMARY KEY (page_id, update_hash)
       )`,
    )
    .catch((error: unknown) => {
      tableReady = undefined;
      throw error;
    }));
}

const postgresAwareness: AwarenessStore = {
  async add(pageId, updates) {
    await ensureTable();

    const knex = PageUpdateModel.knex();

    // The same update seen again only renews its expiration, as in Redis
    for (const update of updates) {
      await knex.raw(
        `INSERT INTO page_awareness (page_id, update_hash, data, expires_at)
         VALUES (?, ?, ?, now() + ? * interval '1 second')
         ON CONFLICT (page_id, update_hash)
         DO UPDATE SET expires_at = EXCLUDED.expires_at`,
        [
          pageId,
          createHash('sha256').update(update).digest('hex'),
          Buffer.from(update),
          AWARENESS_TTL_SECONDS,
        ],
      );
    }

    await knex.raw(
      'DELETE FROM page_awareness WHERE page_id = ? AND expires_at <= now()',
      [pageId],
    );
  },

  async list(pageId) {
    await ensureTable();

    const { rows } = await PageUpdateModel.knex().raw(
      `SELECT data FROM page_awareness
       WHERE page_id = ? AND expires_at > now()
       ORDER BY expires_at`,
      [pageId],
    );

    return rows.map((row: { data: Buffer }) => new Uint8Array(row.data));
  },
};

export function getAwarenessStore(): AwarenessStore {
  return process.env.AWARENESS_BACKEND === 'postgres'
    ? postgresAwareness
    : redisAwareness;
}
