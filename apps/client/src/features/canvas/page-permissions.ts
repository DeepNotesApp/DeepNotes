import type { GroupRoleID } from '@deeplib/misc';
import { rolesMap } from '@deeplib/misc';

/** Everything that decides whether a page can be edited, as plain values. */
export interface PageReadOnlyInput {
  /** `null` when nobody is signed in. */
  userId: string | null | undefined;

  pageDeleted: boolean;
  groupDeleted: boolean;

  userPlan: string | undefined;
  pageIsFree: boolean | undefined;

  /** The user's role in the page's group. */
  role: GroupRoleID | undefined;
}

/**
 * A page is read-only when it or its group is being deleted, when nobody is
 * signed in, when the user's role cannot edit group pages, or when the page
 * is not free and the user is not on the pro plan.
 */
export function isPageReadOnly(input: PageReadOnlyInput): boolean {
  if (input.pageDeleted || input.groupDeleted) {
    return true;
  }

  if (input.userId == null) {
    return true;
  }

  const canEdit =
    input.role != null &&
    !!rolesMap()[input.role]?.permissions.editGroupPages;

  return !canEdit || (input.userPlan !== 'pro' && !input.pageIsFree);
}
