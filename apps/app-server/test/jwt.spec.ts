import { createHmac } from 'crypto';
import { createSigner } from 'fast-jwt';
import jsonwebtoken from 'jsonwebtoken';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Tokens signed by the version of fast-jwt that production ran when these
// were written, valid until 2055. Sessions that exist during an upgrade carry
// tokens like these, and realtime and collab check them with jsonwebtoken.
const OLD_ACCESS_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1aWQiOiJ1c2VyMSIsInNpZCI6InNlc3Npb24xIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjI3MDAwMDAwMDB9.KzsrII-J24Doyi61bRZkek1CZQB2x0M0PLVbB_Zhl1M';
const OLD_REFRESH_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzaWQiOiJzZXNzaW9uMSIsInJmYyI6ImNvZGUxIiwicm1zIjp0cnVlLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MjcwMDAwMDAwMH0.FR2e15RIviCL-h62m7c-LMVbdUDIIg9GJOO68DDNqQQ';

describe('session tokens', () => {
  let jwt: typeof import('../src/utils/jwt');

  beforeAll(async () => {
    vi.stubEnv('ACCESS_SECRET', 'golden-access-secret');
    vi.stubEnv('REFRESH_SECRET', 'golden-refresh-secret');

    jwt = await import('../src/utils/jwt');
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('accepts tokens issued before an upgrade', () => {
    expect(jwt.verifyAccessJWT(OLD_ACCESS_TOKEN)).toMatchObject({
      uid: 'user1',
      sid: 'session1',
    });
    expect(jwt.verifyRefreshJWT(OLD_REFRESH_TOKEN)).toMatchObject({
      sid: 'session1',
      rfc: 'code1',
      rms: true,
    });
    expect(jwt.decodeAccessJWT(OLD_ACCESS_TOKEN)).toMatchObject({
      uid: 'user1',
    });
  });

  it('issues tokens the other servers can check', () => {
    const { accessToken, refreshToken } = jwt.generateTokens({
      userId: 'user2',
      sessionId: 'session2',
      refreshCode: 'code2',
      rememberSession: false,
    });

    expect(jwt.verifyAccessJWT(accessToken)).toMatchObject({
      uid: 'user2',
      sid: 'session2',
    });
    expect(jwt.verifyRefreshJWT(refreshToken)).toMatchObject({
      sid: 'session2',
    });

    // realtime and collab use jsonwebtoken
    expect(
      jsonwebtoken.verify(accessToken, 'golden-access-secret'),
    ).toMatchObject({ uid: 'user2', sid: 'session2' });
    expect(
      jsonwebtoken.verify(OLD_ACCESS_TOKEN, 'golden-access-secret'),
    ).toMatchObject({ uid: 'user1' });
  });

  it('rejects a token signed with another secret, or changed', () => {
    const forged = createSigner({ key: 'another-secret' })({ sid: 'victim' });

    expect(jwt.verifyAccessJWT(forged)).toBeNull();
    expect(jwt.verifyRefreshJWT(forged)).toBeNull();

    const [header, , signature] = OLD_ACCESS_TOKEN.split('.');
    const payload = Buffer.from(
      JSON.stringify({ uid: 'admin', sid: 'session1', exp: 2700000000 }),
    ).toString('base64url');

    expect(jwt.verifyAccessJWT(`${header}.${payload}.${signature}`)).toBeNull();
  });

  it('does not accept an access token as a refresh token', () => {
    expect(jwt.verifyRefreshJWT(OLD_ACCESS_TOKEN)).toBeNull();
    expect(jwt.verifyAccessJWT(OLD_REFRESH_TOKEN)).toBeNull();
  });

  it('rejects an expired token, but can read an expired refresh token', () => {
    const expired = createSigner({
      key: 'golden-refresh-secret',
      expiresIn: 1,
    })({ sid: 'session1', iat: 1000 });

    expect(jwt.verifyRefreshJWT(expired)).toBeNull();
    expect(jwt.verifyExpiredRefreshJWT(expired)).toMatchObject({
      sid: 'session1',
    });
  });

  it('rejects tokens that are not ordinary objects or are unsigned', () => {
    // Signed correctly, but the payload is a JSON array. The signer would
    // turn it into an object, so the token is built by hand.
    const encode = (value: unknown) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const signingInput = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode([
      'uid',
      'x',
    ])}`;
    const array = `${signingInput}.${createHmac(
      'sha256',
      'golden-access-secret',
    )
      .update(signingInput)
      .digest('base64url')}`;
    const unsigned = `${Buffer.from('{"alg":"none"}').toString(
      'base64url',
    )}.${Buffer.from('{"uid":"a"}').toString('base64url')}.`;

    expect(jwt.verifyAccessJWT(array)).toBeNull();
    expect(jwt.verifyAccessJWT(unsigned)).toBeNull();
    expect(jwt.verifyAccessJWT('not a token')).toBeNull();
  });
});
