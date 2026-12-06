import { Y } from '@syncedstore/core';
import { pageKeyrings } from 'src/core/computed/graph';
import { createSnapshot, openSnapshot } from 'src/core/page-crypto';
import { trpcClient } from 'src/core/trpc';
import { revertToSnapshot } from 'src/features/canvas/page-doc';

export async function restorePageSnapshot(input: {
  pageId: string;
  snapshotId: string;
  groupId: string;
  doc: Y.Doc;
}) {
  const pageKeyring = await pageKeyrings()(
    `${input.groupId}:${input.pageId}`,
  ).getAsync();

  if (pageKeyring == null) {
    throw new Error('Page keyring not found.');
  }

  const response = await trpcClient.pages.snapshots.load.query({
    pageId: input.pageId,
    snapshotId: input.snapshotId,
  });

  // Keep the page as it is now, then restore the snapshot

  const preRestore = createSnapshot({
    pageId: input.pageId,
    pageKeyring,
    document: Y.encodeStateAsUpdateV2(input.doc),
  });

  revertToSnapshot(
    input.doc,
    openSnapshot({
      pageId: input.pageId,
      pageKeyring,
      snapshot: response,
    }),
  );

  await trpcClient.pages.snapshots.save.mutate({
    pageId: input.pageId,

    ...preRestore,

    preRestore: true,
  });
}
