import { cipherContext } from '@deeplib/misc';
import { wrapSymmetricKey } from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { pack } from 'msgpackr';
import { beforeAll, describe, expect, it } from 'vitest';

import { openNotification } from '../src/core/notification-content';

beforeAll(async () => {
  await sodium.ready;
});

/** Seals `content` as a sender does, and opens it as the reader does. */
function sendAndOpen(content: unknown) {
  const key = wrapSymmetricKey();

  return openNotification(
    {
      // The key is not sealed for a user here: `decryptKey` gives it back
      encryptedSymmetricKey: key.value,
      encryptedContent: key.encrypt(pack(content), {
        padding: true,
        associatedData: cipherContext('UserNotificationContent'),
      }),
    },
    (sealed) => sealed,
  );
}

describe('openNotification', () => {
  it('reads what was sent', () => {
    expect(
      sendAndOpen({
        recipientType: 'observer',
        groupId: 'group',
        agentId: 'agent',
        agentName: 'Ada',
        targetName: 'Grace',
        removed: true,
      }),
    ).toMatchObject({
      recipientType: 'observer',
      groupId: 'group',
      agentId: 'agent',
      agentName: 'Ada',
      targetName: 'Grace',
      removed: true,
    });
  });

  it('shows a missing or wrong name as unknown', () => {
    const content = sendAndOpen({
      recipientType: 'agent',
      groupId: 'group',
      groupName: 42,
      agentId: {},
    });

    expect(content.groupName).toBe('?');
    expect(content.targetName).toBe('?');
    expect(content.agentId).toBeUndefined();
    expect(content.removed).toBe(false);
  });

  it.each([
    null,
    'text',
    { groupId: 'group' },
    { recipientType: 'agent' },
    { recipientType: 'someone', groupId: 'group' },
  ])('refuses %j', (content) => {
    expect(() => sendAndOpen(content)).toThrow();
  });
});
