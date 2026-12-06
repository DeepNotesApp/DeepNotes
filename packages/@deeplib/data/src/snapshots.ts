import { PageSnapshotModel } from '@deeplib/db';
import type { PageSnapshotInfo, PageSnapshotType } from '@deeplib/misc';
import type { DataAbstraction, DataTransaction } from '@stdlib/data';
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
