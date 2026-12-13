// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// How a session ends: signing out, a kept copy of a refresh token being used,
// and the credentials changing.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createUser, newId, stubSecrets } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

if (enabled) {
  stubSecrets();
}

describe.skipIf(!enabled)('sessions', () => {
  let knex: any;
  let dataAbstraction: any;
  let rateLimits: any;
  let refresh: any;
  let logout: any;
  let generateTokens: any;
  let invalidateAllSessions: any;

  beforeAll(async () => {
    const [support, data, refreshModule, logoutModule, jwt, sessions] =
      await Promise.all([
        import('../../../packages/@deeplib/data/test/support/data'),
        import('@deeplib/data'),
        import('../src/trpc/api/sessions/refresh'),
        import('../src/trpc/api/sessions/logout'),
        import('../src/utils/jwt'),
        import('../src/utils/sessions'),
      ]);

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    rateLimits = new data.PostgresRateLimitStore(data.modelSqlRunner);
    refresh = refreshModule.refresh;
    logout = logoutModule.logout;
    generateTokens = jwt.generateTokens;
    invalidateAllSessions = sessions.invalidateAllSessions;

    await (
      await import('libsodium-wrappers-sumo')
    ).default.ready;
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  async function createSession() {
    const user = await createUser(knex);
    const [deviceId, sessionId, refreshCode] = [newId(), newId(), newId()];

    await knex('devices').insert({
      id: deviceId,
      user_id: user.id,
      hash: Buffer.from(newId()),
      trusted: true,
    });
    await knex('sessions').insert({
      id: sessionId,
      user_id: user.id,
      device_id: deviceId,
      encryption_key: Buffer.alloc(32),
      refresh_code: refreshCode,
      expiration_date: new Date(Date.now() + 60_000),
    });

    const tokens = generateTokens({
      userId: user.id,
      sessionId,
      refreshCode,
      rememberSession: false,
    });

    return { user, deviceId, sessionId, refreshToken: tokens.refreshToken };
  }

  function context(cookies: Record<string, string>) {
    return {
      req: { cookies, headers: {}, socket: {} },
      res: { setCookie: vi.fn(), clearCookie: vi.fn() },
      rateLimits,
      dataAbstraction,
    };
  }

  const isInvalidated = async (sessionId: string) =>
    (await knex('sessions').where('id', sessionId).first()).invalidated;

  const refreshWith = (refreshToken: string, attempt?: string) =>
    refresh({
      ctx: context({ loggedIn: 'true', refreshToken }),
      input: attempt == null ? undefined : { attempt },
    });

  /** A refresh that also gives back the refresh token it set */
  async function refreshedWith(refreshToken: string, attempt: string) {
    const ctx = context({ loggedIn: 'true', refreshToken });
    const answer = await refresh({ ctx, input: { attempt } });
    const [, newToken] = ctx.res.setCookie.mock.calls.find(
      ([name]: [string]) => name === 'refreshToken',
    )!;

    return { answer, refreshToken: newToken as string };
  }

  it('gives the same answer again to whoever lost it', async () => {
    const session = await createSession();

    const first = await refreshedWith(session.refreshToken, 'a'.repeat(21));

    // The answer never arrived: the browser still has the old token
    const again = await refreshedWith(session.refreshToken, 'a'.repeat(21));

    // As bytes: the database answers with Buffers
    const bytes = (answer: typeof first.answer) =>
      [answer.oldSessionKey, answer.newSessionKey].map((key) =>
        Buffer.from(key),
      );

    expect(bytes(again.answer)).toEqual(bytes(first.answer));
    expect(await isInvalidated(session.sessionId)).toBe(false);

    // The cookies arrived, but the browser stopped before storing the keys
    const third = await refreshedWith(again.refreshToken, 'a'.repeat(21));

    expect(bytes(third.answer)).toEqual(bytes(first.answer));

    // And the next refresh carries on from there
    const next = await refreshedWith(third.refreshToken, 'b'.repeat(21));

    expect(Buffer.from(next.answer.oldSessionKey)).toEqual(
      Buffer.from(first.answer.newSessionKey),
    );
  });

  it.each([
    ['without the attempt', undefined],
    ['with another attempt', 'z'.repeat(21)],
  ])('gives a kept token nothing %s', async (_title, attempt) => {
    const session = await createSession();

    await refreshWith(session.refreshToken, 'a'.repeat(21));
    await knex('rate_limits').where('key', 'like', 'refresh-code-%').delete();

    await expect(
      refreshWith(session.refreshToken, attempt),
    ).rejects.toThrow();
    expect(await isInvalidated(session.sessionId)).toBe(true);
  });

  it('gives nothing again once the session is over', async () => {
    const session = await createSession();

    await refreshWith(session.refreshToken, 'a'.repeat(21));
    await invalidateAllSessions(dataAbstraction, session.user.id);

    await expect(
      refreshWith(session.refreshToken, 'a'.repeat(21)),
    ).rejects.toThrow();
  });

  it('ends when a refresh token replaced a while ago comes back', async () => {
    const session = await createSession();

    await refreshWith(session.refreshToken);

    // Two requests that crossed: refused, and no more than that
    await expect(refreshWith(session.refreshToken)).rejects.toThrow();
    expect(await isInvalidated(session.sessionId)).toBe(false);

    // Once the moment has passed, it can only be a kept copy
    await knex('rate_limits').where('key', 'like', 'refresh-code-%').delete();

    await expect(refreshWith(session.refreshToken)).rejects.toThrow();
    expect(await isInvalidated(session.sessionId)).toBe(true);
  });

  it('ends on signing out even when the access token has expired', async () => {
    const session = await createSession();

    await logout({
      ctx: context({ refreshToken: session.refreshToken }) as any,
    });

    expect(await isInvalidated(session.sessionId)).toBe(true);
  });

  it('forgets trusted devices when every session is ended', async () => {
    const session = await createSession();

    await invalidateAllSessions(dataAbstraction, session.user.id);

    expect(await isInvalidated(session.sessionId)).toBe(true);
    expect(
      (await knex('devices').where('id', session.deviceId).first()).trusted,
    ).toBe(false);
  });
});
