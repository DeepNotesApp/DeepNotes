import { textToBytes } from '@stdlib/misc';
import { describe, expect, it } from 'vitest';

import { createGroupInvitationNames } from '../src/core/computed/group-invitation-names';
import { createGroupRequestNames } from '../src/core/computed/group-request-names';
import type { ClientServices } from '../src/core/services';

// "Encryption" that only tags the text, so the specs are about which key is
// used for which case, not about libsodium
const sealed = (by: string, text: string) =>
  textToBytes(`${by}:${text}`) as Uint8Array;
const opener = (by: string) => ({
  decrypt: (bytes: Uint8Array) => {
    const text = new TextDecoder().decode(bytes);

    if (!text.startsWith(`${by}:`)) throw new Error('wrong key');

    return textToBytes(text.slice(by.length + 1));
  },
});

function setup(rows: Record<string, Record<string, Uint8Array>>) {
  const services = {
    userId: 'me',
    keyPair: opener('own-keypair'),
    symmetricKeyring: opener('own-keyring'),
    realtime: {
      globalCtx: {
        hgetAsync: async (table: string, key: string, field: string) =>
          rows[`${table}/${key}`]?.[field],
      },
    },
  } as unknown as ClientServices;

  const groupPrivateKeyrings = ((groupId: string) => ({
    getAsync: async () => (groupId === 'g-known' ? opener('group') : undefined),
  })) as never;

  return {
    invitations: createGroupInvitationNames(services, { groupPrivateKeyrings }),
    requests: createGroupRequestNames(services, { groupPrivateKeyrings }),
  };
}

describe('invitation and request names', () => {
  const { invitations, requests } = setup({
    'group-join-invitation/g-known:other': {
      'encrypted-name': sealed('group', 'Ana'),
    },
    'group-join-invitation/g-known:me': {
      'encrypted-name-for-user': sealed('own-keypair', 'Me, invited'),
    },
    'group-join-request/g-known:me': {
      'encrypted-name-for-user': sealed('own-keyring', 'Me, asking'),
    },
    'group-join-request/g-known:other': {
      'encrypted-name': sealed('group', 'Bob'),
    },
    'group-join-invitation/g-lost:other': {
      'encrypted-name': sealed('group', 'Cy'),
    },
    'group-join-invitation/g-known:broken': {
      'encrypted-name': sealed('another-group', 'x'),
    },
  });

  it("opens someone else's name with the group's key, for both kinds", async () => {
    expect(await invitations('g-known:other').getAsync()).toEqual({
      text: 'Ana',
      status: 'success',
    });
    expect(await requests('g-known:other').getAsync()).toEqual({
      text: 'Bob',
      status: 'success',
    });
  });

  it("opens the user's own copy with the key that kind uses", async () => {
    expect((await invitations('g-known:me').getAsync()).text).toBe(
      'Me, invited',
    );
    expect((await requests('g-known:me').getAsync()).text).toBe('Me, asking');
  });

  it('says so when there is nothing, or no key to open it', async () => {
    expect(await invitations('g-known:nobody').getAsync()).toEqual({
      text: '[Unknown user]',
      status: 'unknown',
    });
    expect(await invitations('g-lost:other').getAsync()).toEqual({
      text: '[Encrypted name]',
      status: 'encrypted',
    });
  });

  it('shows a name it cannot open as encrypted, not as a success', async () => {
    expect(await invitations('g-known:broken').getAsync()).toEqual({
      text: '[Encrypted name]',
      status: 'encrypted',
    });
  });
});
