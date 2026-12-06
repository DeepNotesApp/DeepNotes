import { Y } from '@syncedstore/core';
import { pageKeyrings } from 'src/core/computed/graph';
import { createSnapshot } from 'src/core/page-crypto';
import { trpcClient } from 'src/core/trpc';

export async function savePageSnapshot(input: {
  pageId: string;
  groupId: string;
  doc: Y.Doc;
}) {
  const pageKeyring = pageKeyrings()(`${input.groupId}:${input.pageId}`).get();

  if (pageKeyring == null) {
    throw new Error('Page keyring not found.');
  }

  await trpcClient.pages.snapshots.save.mutate({
    pageId: input.pageId,

    ...createSnapshot({
      pageId: input.pageId,
      pageKeyring,
      document: Y.encodeStateAsUpdateV2(input.doc),
    }),
  });
}
