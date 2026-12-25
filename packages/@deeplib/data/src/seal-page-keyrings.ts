import { isKeyringReadable, sealKeyring } from '@stdlib/crypto';
import type { Knex } from 'knex';

export interface SealReport {
  pages: number;
  /** Pages whose keyring anyone with the database could use */
  readable: number;
  /** Of those, in a public group: anyone may read it, so there is nothing to lock */
  inPublicGroups: number;
  /** Sealed, or that would be without `apply` */
  sealed: number;
  /** Changed by somebody meanwhile, and left alone: the next run sees to them */
  changed: number;
  /** Left as they are */
  failed: { pageId: string; reason: string }[];
}

/**
 * Locks the page keyrings that are stored unwrapped, as the first page of
 * accounts made before 2026-12-06 has it, with the public key of their group.
 * Its members open them with the private key, which the server cannot read
 * (`unsealPageKeyring` in the client: a client without it cannot open the page,
 * so it must be live first).
 *
 * The keys themselves stay the same, so a browser that already has the page
 * open goes on working. That is also why nobody is told of the change: a tab
 * with an older version could not open what it would then be sent.
 *
 * Only reports what it would do unless `apply` is set. Safe to interrupt and to
 * run again.
 */
export async function sealReadablePageKeyrings({
  knex,
  apply,
  limit = Infinity,
  pageId,
  batchSize = 200,
}: {
  knex: Knex;
  apply: boolean;
  /** How many to seal at most */
  limit?: number;
  /** Only this page */
  pageId?: string;
  batchSize?: number;
}): Promise<SealReport> {
  const report: SealReport = {
    pages: 0,
    readable: 0,
    inPublicGroups: 0,
    sealed: 0,
    changed: 0,
    failed: [],
  };

  let lastPageId = '';

  while (report.sealed < limit) {
    const rows: {
      id: string;
      keyring: Buffer;
      publicKeyring: Buffer;
      isPublic: boolean;
    }[] = await knex('pages')
      .join('groups', 'groups.id', 'pages.group_id')
      .where('pages.id', '>', lastPageId)
      .modify((query) => {
        if (pageId != null) {
          void query.where('pages.id', pageId);
        }
      })
      .orderBy('pages.id')
      .limit(batchSize)
      .select({
        id: 'pages.id',
        keyring: 'pages.encrypted_symmetric_keyring',
        publicKeyring: 'groups.public_keyring',
        isPublic: knex.raw('groups.access_keyring is not null'),
      });

    if (rows.length === 0) {
      break;
    }

    for (const row of rows) {
      if (report.sealed >= limit) {
        break;
      }

      report.pages++;

      if (!isKeyringReadable(row.keyring)) {
        continue;
      }

      report.readable++;

      if (row.isPublic) {
        report.inPublicGroups++;
        continue;
      }

      let sealed: Uint8Array;

      try {
        sealed = await sealKeyring(
          new Uint8Array(row.keyring),
          new Uint8Array(row.publicKeyring),
        );
      } catch (error) {
        report.failed.push({
          pageId: row.id,
          reason: error instanceof Error ? error.message : String(error),
        });
        continue;
      }

      if (apply && !(await replaceKeyring(knex, row, sealed))) {
        report.changed++;
        continue;
      }

      report.sealed++;
    }

    lastPageId = rows[rows.length - 1].id;
  }

  return report;
}

/**
 * Only if both keyrings are still what was read. Browsers replace them without
 * a lock that could be taken here: a rotation of the page's key, of the group's
 * keys or a move to another group. Each writes the page's keyring whole, so
 * whichever comes second leaves one that opens.
 */
async function replaceKeyring(
  knex: Knex,
  row: { id: string; keyring: Buffer; publicKeyring: Buffer },
  sealed: Uint8Array,
) {
  const count = await knex('pages')
    .where('id', row.id)
    .where('encrypted_symmetric_keyring', row.keyring)
    .whereExists((query) =>
      query
        .select(knex.raw('1'))
        .from('groups')
        .whereRaw('groups.id = pages.group_id')
        .whereNull('groups.access_keyring')
        .where('groups.public_keyring', row.publicKeyring),
    )
    .update({ encrypted_symmetric_keyring: Buffer.from(sealed) });

  return count === 1;
}
