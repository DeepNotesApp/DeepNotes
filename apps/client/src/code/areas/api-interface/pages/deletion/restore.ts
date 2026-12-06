import { trpcClient } from 'src/code/trpc';
export async function restorePageDeletion(pageId: string) {
  await trpcClient.pages.deletion.restore.mutate({ pageId });
}
