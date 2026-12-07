import type { IGroupRole } from '@deeplib/misc';
import { rolesMap } from '@deeplib/misc';

import type { AppDataAbstraction } from './utils';

export async function userHasPermission(
  dataAbstraction: AppDataAbstraction,
  userId: string | null | undefined,
  groupId: string | null | undefined,
  permission: keyof IGroupRole['permissions'],
) {
  if (groupId == null) {
    return false;
  }

  if (userId != null) {
    const groupMemberRole = await dataAbstraction.hget(
      'group-member',
      `${groupId}:${userId}`,
      'role',
    );

    if (
      groupMemberRole != null &&
      rolesMap()[groupMemberRole]?.permissions[permission]
    ) {
      return true;
    }
  }

  const groupIsPublic = await dataAbstraction.hget(
    'group',
    groupId,
    'is-public',
  );

  return !!groupIsPublic && permission === 'viewGroupPages';
}
