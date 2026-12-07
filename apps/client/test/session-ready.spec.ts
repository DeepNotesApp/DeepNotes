import { describe, expect, it, vi } from 'vitest';

import { isSessionReady } from '../src/features/auth/session-ready';

describe('isSessionReady', () => {
  const session = (loggedIn: boolean, validAfterRefresh: boolean) => {
    let valid = false;

    return {
      loggedIn: () => loggedIn,
      refresh: vi.fn(async () => {
        valid = validAfterRefresh;
      }),
      accessTokenValid: async () => valid,
    };
  };

  it('lets a visitor connect at once', async () => {
    const visitor = session(false, false);

    expect(await isSessionReady(visitor)).toBe(true);
    expect(visitor.refresh).not.toHaveBeenCalled();
  });

  it('refreshes before a user connects', async () => {
    expect(await isSessionReady(session(true, true))).toBe(true);
  });

  it('holds a user back while the token cannot be refreshed', async () => {
    expect(await isSessionReady(session(true, false))).toBe(false);
  });
});
