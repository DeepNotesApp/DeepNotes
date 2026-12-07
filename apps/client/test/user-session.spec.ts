import type { UserKeys } from 'src/core/user-session';
import { describe, expect, it } from 'vitest';

import { userSession } from '../src/core/user-session';

describe('userSession', () => {
  it('has no keys until unlocked, and says so', () => {
    expect(userSession.isUnlocked).toBe(false);
    expect(() => userSession.symmetricKeyring).toThrow('not unlocked');
    expect(userSession.personalGroupId).toBeUndefined();

    const keys = {
      keyPair: {},
      symmetricKeyring: {},
      personalGroupId: 'group',
    } as unknown as UserKeys;

    userSession.unlock(keys);

    expect(userSession.isUnlocked).toBe(true);
    expect(userSession.symmetricKeyring).toBe(keys.symmetricKeyring);
    expect(userSession.personalGroupId).toBe('group');
  });
});
