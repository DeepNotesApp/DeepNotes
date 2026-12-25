import type { AppDataAbstraction } from '@deeplib/data';
import { PageLinkModel } from '@deeplib/db';
import { once } from 'lodash';
import {
  contentBytes,
  lockedKeyringBytes,
  valueBytes,
} from 'src/utils/zod-bytes';
import { recordOf } from 'src/utils/zod-collections';
import { z } from 'zod';

export const pageCreationSchema = once(() =>
  z.object({
    pageEncryptedSymmetricKeyring: lockedKeyringBytes(),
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

  await publishPageBacklinks(input.targetPageId, input.dataAbstraction);
}

/** Tells whoever is listening what now links to the page. */
export async function publishPageBacklinks(
  pageId: string,
  dataAbstraction: AppDataAbstraction,
) {
  const links = await PageLinkModel.query()
    .where('target_page_id', pageId)
    .orderBy('last_activity_date', 'desc')
    .limit(100)
    .select('source_page_id');

  await dataAbstraction.hmset('page-backlinks', pageId, {
    list: links.map((link) => link.source_page_id),
  });
}
