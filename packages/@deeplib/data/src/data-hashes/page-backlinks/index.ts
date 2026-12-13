import { validateDataHash } from '@stdlib/data/src/universal';

import { serverModel } from '../../server-model';
import { list } from './list';

const PageLinkModel = serverModel(async () =>
  process.env.CLIENT ? null : (await import('@deeplib/db')).PageLinkModel,
);

export const pageBacklinks = validateDataHash({
  model: PageLinkModel,

  get: async ({ suffix: pageId, trx }) =>
    await (await PageLinkModel())
      .query(trx)
      .where('target_page_id', pageId)
      .orderBy('last_activity_date', 'DESC')
      .limit(100)
      .select('source_page_id'),

  fields: {
    list,
  },
});
