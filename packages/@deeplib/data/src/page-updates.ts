import { PageUpdateModel } from '@deeplib/db';

/** The page's updates not yet merged into one, oldest first, with their index. */
export async function getPageUpdates(
  pageId: string,
): Promise<[number, Uint8Array][]> {
  return (
    await PageUpdateModel.query()
      .where('page_id', pageId)
      .orderBy('index')
      .select('index', 'encrypted_data')
  ).map<[number, Uint8Array]>((pageUpdate) => [
    Number(pageUpdate.index),
    pageUpdate.encrypted_data,
  ]);
}
