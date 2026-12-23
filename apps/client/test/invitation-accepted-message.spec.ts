import { expect, it, vi } from 'vitest';

const name = vi.hoisted(() => ({ text: '', status: 'success' }));

vi.mock('src/core/computed/graph', () => ({
  groupNames: () => () => ({ getAsync: async () => name }),
}));

it.each([
  ['success', 'Team', 'the group Team.'],
  // Right after joining, before the group's key arrives
  ['encrypted', '[Group abc]', 'the group.'],
])('says which group was joined (%s)', async (status, text, end) => {
  Object.assign(name, { status, text });

  const { getGroupInvitationAcceptedNotificationInfo } = await import(
    'src/features/notifications/group-invitation-accepted'
  );
  const { message } = await getGroupInvitationAcceptedNotificationInfo({
    recipientType: 'agent',
    groupId: 'abc',
  } as any);

  expect(message).toBe(`You have accepted the invitation to join ${end}`);
});
