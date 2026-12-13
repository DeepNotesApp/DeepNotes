import type { DataField } from '@stdlib/data';
import { splitStr } from '@stdlib/misc';

import { userHasPermission } from '../../roles';

/**
 * The name a user gave themselves in a group, for the hashes keyed
 * `<groupId>:<userId>` (member, join request, join invitation): that user
 * reads and writes it, and whoever can view the group's pages reads it.
 */
export function userNameField<
  TModel extends { encrypted_name: unknown },
>(): DataField<TModel> {
  return {
    notifyUpdates: true,

    userGettable: async ({ userId, suffix, dataAbstraction }) => {
      const [groupId, targetId] = splitStr(suffix, ':', 2);

      return (
        userId === targetId ||
        (await userHasPermission(
          dataAbstraction,
          userId,
          groupId,
          'viewGroupPages',
        ))
      );
    },
    valueType: 'bytes',
    userSettable: ({ userId, suffix }) =>
      userId === splitStr(suffix, ':', 2)[1],

    columns: ['encrypted_name'] as Extract<keyof TModel, string>[],
  };
}
