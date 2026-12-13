// Whether a page can be opened, from what is known about it. The checks are in
// order of what the visitor should be told first.

/** A keyring as far as the gate cares: whether we could unwrap it. */
export type KeyringState = 'unlocked' | 'locked';

export interface PageGateFacts {
  /** Some value asked from the realtime server has not arrived yet. */
  loading: boolean;

  /** Null for a page that does not exist. */
  groupId: string | null | undefined;

  pageDeletionDate?: Date;
  groupDeletionDate?: Date;
  now: Date;

  groupIsPublic?: boolean;
  joinRequestRejected?: boolean;
  invited?: boolean;
  /** Null or undefined when the visitor is not a member. */
  memberRole?: string | null;

  /** Undefined while being read or derived. */
  groupContentKeyring?: KeyringState;
  pageKeyring?: KeyringState;
}

export type BlockedStatus =
  | 'page-nonexistent'
  | 'group-deleted'
  | 'page-deleted'
  | 'rejected'
  | 'invited'
  | 'unauthorized'
  | 'password';

export type PageGate =
  /** Not enough is known yet. */
  | { kind: 'wait' }
  | { kind: 'open' }
  | { kind: 'blocked'; status: BlockedStatus }
  /** The group is unlocked but the page's key does not open with it. */
  | { kind: 'unreadable' };

const blocked = (status: BlockedStatus): PageGate => ({
  kind: 'blocked',
  status,
});

export function pageGate(facts: PageGateFacts): PageGate {
  if (facts.loading) {
    return { kind: 'wait' };
  }

  const due = (date?: Date) => date != null && facts.now > date;

  if (
    facts.groupId == null ||
    due(facts.pageDeletionDate) ||
    due(facts.groupDeletionDate)
  ) {
    return blocked('page-nonexistent');
  }

  if (facts.groupDeletionDate != null) {
    return blocked('group-deleted');
  }

  if (facts.pageDeletionDate != null) {
    return blocked('page-deleted');
  }

  if (facts.joinRequestRejected) {
    return blocked('rejected');
  }

  if (facts.invited) {
    return blocked('invited');
  }

  if (!facts.groupIsPublic && facts.memberRole == null) {
    return blocked('unauthorized');
  }

  if (facts.groupContentKeyring === 'locked') {
    return blocked('password');
  }

  if (facts.pageKeyring === 'unlocked') {
    return { kind: 'open' };
  }

  return facts.pageKeyring === 'locked' &&
    facts.groupContentKeyring === 'unlocked'
    ? { kind: 'unreadable' }
    : { kind: 'wait' };
}
