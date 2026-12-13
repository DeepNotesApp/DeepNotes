import { describe, expect, it } from 'vitest';

import type { PageGateFacts } from '../src/features/page-view/page-gate';
import { pageGate } from '../src/features/page-view/page-gate';

const now = new Date('2026-01-10');
const past = new Date('2026-01-01');
const future = new Date('2026-02-01');

/** A member opening a page of a private group. */
const facts = (changes: Partial<PageGateFacts> = {}): PageGateFacts => ({
  loading: false,
  groupId: 'group',
  now,
  memberRole: 'owner',
  groupContentKeyring: 'unlocked',
  pageKeyring: 'unlocked',
  ...changes,
});

const status = (changes: Partial<PageGateFacts>) => {
  const gate = pageGate(facts(changes));

  return gate.kind === 'blocked' ? gate.status : gate.kind;
};

describe('pageGate', () => {
  it.each<[string, Partial<PageGateFacts>, string]>([
    ['a member with the keys', {}, 'open'],
    ['values still on their way', { loading: true, groupId: null }, 'wait'],
    ['no such page', { groupId: null }, 'page-nonexistent'],
    [
      'a page past its deletion',
      { pageDeletionDate: past },
      'page-nonexistent',
    ],
    [
      'a group past its deletion',
      { groupDeletionDate: past },
      'page-nonexistent',
    ],
    ['a page in the trash', { pageDeletionDate: future }, 'page-deleted'],
    [
      'a group in the trash, before its page',
      { pageDeletionDate: future, groupDeletionDate: future },
      'group-deleted',
    ],
    ['a rejected join request', { joinRequestRejected: true }, 'rejected'],
    ['an invitation', { invited: true }, 'invited'],
    ['a stranger', { memberRole: null }, 'unauthorized'],
    [
      'a stranger on a public group',
      { memberRole: null, groupIsPublic: true },
      'open',
    ],
    ['a password', { groupContentKeyring: 'locked' }, 'password'],
    [
      'no keys yet',
      { groupContentKeyring: undefined, pageKeyring: undefined },
      'wait',
    ],
    ['the page key still to come', { pageKeyring: undefined }, 'wait'],
    ['a page key that does not open', { pageKeyring: 'locked' }, 'unreadable'],
  ])('%s', (_name, changes, expected) => {
    expect(status(changes)).toBe(expected);
  });
});
