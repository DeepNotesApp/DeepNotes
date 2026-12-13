import type { PageModel } from '@deeplib/db';
import type { DataField } from '@stdlib/data';

import { userHasPermission } from '../../roles';
import type { DataPrefix } from '..';

/** A page's encrypted title: group members who can view pages read it, those who can edit pages write it. */
export function pageTitleField(
  column: 'encrypted_absolute_title' | 'encrypted_relative_title',
): DataField<PageModel> {
  return {
    notifyUpdates: true,

    userGettable: async ({ userId, suffix: pageId, dataAbstraction }) =>
      await userHasPermission(
        dataAbstraction,
        userId,
        await dataAbstraction.hget('page', pageId, 'group-id'),
        'viewGroupPages',
      ),
    valueType: 'bytes',
    userSettable: async ({ userId, suffix: pageId, dataAbstraction }) => {
      const groupId = await dataAbstraction.hget<DataPrefix>(
        'page',
        pageId,
        'group-id',
      );

      return await userHasPermission(
        dataAbstraction,
        userId,
        groupId,
        'editGroupPages',
      );
    },

    columns: [column],
  };
}
