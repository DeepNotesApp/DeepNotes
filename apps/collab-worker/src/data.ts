import { createPubSub, dataHashes } from '@deeplib/data';
import { PageUpdateModel } from '@deeplib/db';
import { DataAbstraction } from '@stdlib/data';

/**
 * Each room has its own: reads on their way are shared, and Workers don't let
 * one Durable Object wait for another's. Nobody listens (a page lives in one
 * room, and nothing else needs telling), so no listening connection is opened.
 * The database is the Knex of the room that is running (@deeplib/workers/knex).
 */
export function createRoomDataAbstraction() {
  return new DataAbstraction(dataHashes, createPubSub());
}

export interface PageAccess {
  /** Whoever the session belongs to; undefined without a session */
  userId?: string;
  /** Also true of a session that does not exist */
  sessionInvalidated: boolean;
  userPlan?: string;
  /** Undefined when the page does not exist */
  pageGroupId?: string;
  pageIsFree: boolean;
  groupIsPublic: boolean;
  /** The user's role in the page's group */
  role?: string;
}

/**
 * Everything that decides what a connection may do, in one query: it is asked
 * again every few seconds for as long as someone edits.
 */
export async function getPageAccess(
  pageId: string,
  sessionId: string | undefined,
): Promise<PageAccess> {
  const { rows } = await PageUpdateModel.knex().raw(
    `SELECT s.user_id, COALESCE(s.invalidated, s.id IS NULL) AS invalidated,
            u.plan, p.group_id, p.free,
            g.access_keyring IS NOT NULL AS is_public, m.role
     FROM (SELECT) AS one
     LEFT JOIN sessions s ON s.id = ?
     LEFT JOIN users u ON u.id = s.user_id
     LEFT JOIN pages p ON p.id = ?
     LEFT JOIN groups g ON g.id = p.group_id
     LEFT JOIN group_members m ON m.group_id = p.group_id AND m.user_id = s.user_id`,
    [sessionId ?? null, pageId],
  );

  const row = rows[0];

  return {
    userId: row.user_id ?? undefined,
    sessionInvalidated: row.invalidated,
    userPlan: row.plan ?? undefined,
    pageGroupId: row.group_id ?? undefined,
    pageIsFree: !!row.free,
    groupIsPublic: row.is_public,
    role: row.role ?? undefined,
  };
}

/**
 * The page's stored updates after `after`, oldest first, as many as fit in the
 * limits (and always one). `more` says whether some are left.
 */
export async function getPageUpdatesPart(
  pageId: string,
  after: number,
  limits: { bytes: number; updates: number },
): Promise<{ updates: [number, Uint8Array][]; more: boolean }> {
  // One statement, so that a merge can't happen halfway. `octet_length` does
  // not read the data itself
  const { rows } = await PageUpdateModel.knex().raw(
    `WITH coming AS (
       SELECT index, octet_length(encrypted_data) AS size
       FROM page_updates WHERE page_id = ? AND index > ?
       ORDER BY index LIMIT ?
     ), sized AS (
       SELECT index, row_number() OVER w AS n, sum(size) OVER w AS total,
              count(*) OVER () AS found
       FROM coming WINDOW w AS (ORDER BY index)
     )
     SELECT u.index, u.encrypted_data, s.found
     FROM sized s
     JOIN page_updates u ON u.page_id = ? AND u.index = s.index
     WHERE s.n = 1 OR (s.n <= ? AND s.total <= ?)
     ORDER BY u.index`,
    [pageId, after, limits.updates + 1, pageId, limits.updates, limits.bytes],
  );

  return {
    updates: rows.map(
      (row: { index: string; encrypted_data: Buffer }): [number, Uint8Array] => [
        Number(row.index),
        row.encrypted_data,
      ],
    ),
    more: rows.length > 0 && rows.length < Number(rows[0].found),
  };
}

/** How much is stored of the page, apart from its oldest update: the last merge. */
export async function getPageUpdatesSize(pageId: string) {
  const { rows } = await PageUpdateModel.knex().raw(
    `SELECT count(*) AS count, COALESCE(sum(size) FILTER (WHERE n > 1), 0) AS bytes
     FROM (
       SELECT octet_length(encrypted_data) AS size,
              row_number() OVER (ORDER BY index) AS n
       FROM page_updates WHERE page_id = ?
     ) AS sized`,
    [pageId],
  );

  return { count: Number(rows[0].count), bytes: Number(rows[0].bytes) };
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
