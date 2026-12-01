import { reencryptUserEmail } from '@deeplib/data';
import type { Knex } from 'knex';

const _columns = ['encrypted_email', 'encrypted_new_email'] as const;

export interface RotationReport {
  users: number;
  /** Users with an address that the current key couldn't read */
  outdated: number;
  /** Values that neither key can read. They're left as they are */
  unreadable: { userId: string; column: string }[];
}

/**
 * Re-encrypts users' addresses with `USER_EMAIL_ENCRYPTION_KEY`, reading the
 * old ones with `USER_EMAIL_ENCRYPTION_KEY_FALLBACK`. Only reports what it
 * would do unless `apply` is set. Safe to interrupt and to run again.
 */
export async function rotateUserEmailKey({
  knex,
  apply,
  batchSize = 100,
}: {
  knex: Knex;
  apply: boolean;
  batchSize?: number;
}) {
  const report: RotationReport = { users: 0, outdated: 0, unreadable: [] };

  let lastUserId = '';

  for (;;) {
    const rows = await knex.transaction(async (trx) => {
      const query = trx('users')
        .select('id', ..._columns)
        .where('id', '>', lastUserId)
        .orderBy('id')
        .limit(batchSize);

      // Nobody may change an address between reading and rewriting it
      const rows = await (apply ? query.forUpdate() : query);

      for (const row of rows) {
        const changes: Record<string, Buffer> = {};

        for (const column of _columns) {
          if (row[column] == null) {
            continue;
          }

          try {
            const value = reencryptUserEmail(row[column]);

            if (value != null) {
              changes[column] = Buffer.from(value);
            }
          } catch (error) {
            report.unreadable.push({ userId: row.id, column });
          }
        }

        if (Object.keys(changes).length > 0) {
          report.outdated++;

          if (apply) {
            await trx('users').where('id', row.id).update(changes);
          }
        }
      }

      return rows;
    });

    if (rows.length === 0) {
      return report;
    }

    report.users += rows.length;
    lastUserId = rows[rows.length - 1].id;
  }
}

export function checkRotationKeys(env = process.env) {
  const { USER_EMAIL_ENCRYPTION_KEY: current } = env;
  const { USER_EMAIL_ENCRYPTION_KEY_FALLBACK: fallback } = env;

  if (!current || !fallback) {
    throw new Error(
      'Set USER_EMAIL_ENCRYPTION_KEY to the new key and USER_EMAIL_ENCRYPTION_KEY_FALLBACK to the old one.',
    );
  }

  if (current === fallback) {
    throw new Error('The new key and the old key are the same.');
  }

  for (const key of [current, fallback]) {
    if (Buffer.from(key, 'base64').length !== 32) {
      throw new Error('Each key must be 32 bytes, in base64.');
    }
  }
}
