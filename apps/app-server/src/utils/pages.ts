import type { AppDataAbstraction } from '@deeplib/data';
import { PageLinkModel } from '@deeplib/db';
import { once, pull } from 'lodash';
import { contentBytes, valueBytes } from 'src/utils/zod-bytes';
import { recordOf } from 'src/utils/zod-collections';
import { z } from 'zod';

export const pageCreationSchema = once(() =>
  z.object({
    pageEncryptedSymmetricKeyring: valueBytes(),
    pageEncryptedRelativeTitle: valueBytes(),
    pageEncryptedAbsoluteTitle: valueBytes(),
  }),
);

export const pageKeyRotationSchema = once(() =>
  pageCreationSchema().extend({
    pageEncryptedUpdate: contentBytes(),
    pageEncryptedSnapshots: recordOf(
      z.object({
        encryptedSymmetricKey: valueBytes(),
        encryptedData: contentBytes(),
      }),
    ),
  }),
);

export async function addPageBacklink(input: {
  targetPageId: string;
  sourcePageId: string;
  dataAbstraction: AppDataAbstraction;
}) {
  // Insert page link

  await PageLinkModel.query()
    .insert({
      target_page_id: input.targetPageId,
      source_page_id: input.sourcePageId,

      last_activity_date: new Date(),
    })
    .onConflict(['source_page_id', 'target_page_id'])
    .merge();

  // Update backlinks on cache

  const pageBacklinks: string[] = await input.dataAbstraction.hget(
    'page-backlinks',
    input.targetPageId,
    'list',
  );

  // Prepend source page ID to backlinks

  pull(pageBacklinks, input.sourcePageId);
  pageBacklinks.splice(0, 0, input.sourcePageId);

  while (pageBacklinks.length > 100) {
    pageBacklinks.pop();
  }

  // Update backlinks

  await input.dataAbstraction.hmset('page-backlinks', input.targetPageId, {
    list: pageBacklinks,
  });
}
