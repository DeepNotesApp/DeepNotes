import { describe, expect, it } from 'vitest';

import { userMayGet } from '../src/user-access';

const params = { dataAbstraction: {} as any, userId: 'u', suffix: 's' };

describe('userMayGet', () => {
  it('refuses when an asynchronous rule says no', async () => {
    await expect(
      userMayGet({ userGettable: async () => false } as any, params),
    ).resolves.toBe(false);
  });

  it('allows when an asynchronous rule says yes', async () => {
    await expect(
      userMayGet({ userGettable: async () => true } as any, params),
    ).resolves.toBe(true);
  });

  it('refuses a field with no rule, or an unknown field', async () => {
    await expect(userMayGet({} as any, params)).resolves.toBe(false);
    await expect(userMayGet(undefined, params)).resolves.toBe(false);
  });
});
