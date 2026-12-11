import { PageSnapshotModel } from '@deeplib/db';
import type { PageSnapshotInfo, PageSnapshotType } from '@deeplib/misc';
import type { DataAbstraction, DataTransaction } from '@stdlib/data';
import { patchMultiple } from '@stdlib/db';
import { addDays } from '@stdlib/misc';

import type { dataHashes } from './data-hashes';

export async function insertPageSnapshot(input: {
  dataAbstraction: DataAbstraction<typeof dataHashes>;

  pageId: string;
  authorId: string;

  encryptedSymmetricKey: Uint8Array;
  encryptedData: Uint8Array;

  type: PageSnapshotType;

  dtrx: DataTransaction;
}) {
  const pageSnapshotInfos: PageSnapshotInfo[] =
    await input.dataAbstraction.hget('page-snapshots', input.pageId, 'infos');

  const pageSnapshot = await PageSnapshotModel.query(input.dtrx.trx)
    .insert({
      page_id: input.pageId,
      encrypted_symmetric_key: input.encryptedSymmetricKey,
      encrypted_data: input.encryptedData,
      author_id: input.authorId,
      type: input.type,
    })
    .returning(['id', 'creation_date']);

  // Add new snapshot

  pageSnapshotInfos.unshift({
    id: pageSnapshot.id,
    creationDate: pageSnapshot.creation_date,
    authorId: pageSnapshot.author_id,
    type: pageSnapshot.type,
  });

  // Trim excess snapshots

  const deletedSnapshotIds: string[] = [];

  while (pageSnapshotInfos.length > 10) {
    const oldest = pageSnapshotInfos.at(-1);

    if (oldest == null || new Date() <= addDays(oldest.creationDate, 14)) {
      break;
    }

    deletedSnapshotIds.push(oldest.id);
    pageSnapshotInfos.pop();
  }

  await PageSnapshotModel.query(input.dtrx.trx)
    .whereIn('id', deletedSnapshotIds)
    .delete();

  // Update page snapshot infos

  await input.dataAbstraction.hmset(
    'page-snapshots',
    input.pageId,
    { infos: pageSnapshotInfos },
    { dtrx: input.dtrx },
  );
}

// A snapshot id comes from a client, so every access names the page too: the
// permission was checked on the page, not on whatever else the id may point at

export function pageSnapshotQuery(
  pageId: string,
  snapshotId: string,
  trx?: DataTransaction['trx'],
) {
  return PageSnapshotModel.query(trx)
    .where('page_id', pageId)
    .where('id', snapshotId);
}

/** Re-encrypted keys (and data) of snapshots of one page */
export async function updatePageSnapshots(input: {
  pageId: string;
  snapshots: [
    id: string,
    values: { encryptedSymmetricKey: Uint8Array; encryptedData?: Uint8Array },
  ][];
  dtrx: DataTransaction;
}) {
  const withData = input.snapshots.some(
    ([, { encryptedData }]) => encryptedData != null,
  );

  await patchMultiple(
    'page_snapshots',

    ['id', 'encrypted_symmetric_key', ...(withData ? ['encrypted_data'] : [])],
    ['char(21)', 'bytea', ...(withData ? ['bytea'] : [])],
    input.snapshots.map(([id, { encryptedSymmetricKey, encryptedData }]) => [
      id,
      encryptedSymmetricKey,
      ...(withData ? [encryptedData] : []),
    ]),

    'page_snapshots.id = values.id',
    `encrypted_symmetric_key = values.encrypted_symmetric_key${
      withData ? ', encrypted_data = values.encrypted_data' : ''
    }`,
    { page_id: input.pageId },

    { trx: input.dtrx.trx },
  );
}
