import type { AccessTokenPayload, RefreshTokenPayload } from '@deeplib/misc';
import {
  ACCESS_TOKEN_DURATION,
  REFRESH_TOKEN_LONG_DURATION,
  REFRESH_TOKEN_SHORT_DURATION,
} from '@deeplib/misc';
import { createDecoder } from 'fast-jwt';
import { createSigner, createVerifier } from 'fast-jwt';

import { requireSecret } from './require-secret';

const ACCESS_SECRET = requireSecret('ACCESS_SECRET', process.env.ACCESS_SECRET);
const REFRESH_SECRET = requireSecret(
  'REFRESH_SECRET',
  process.env.REFRESH_SECRET,
);

const signAccessJWT = createSigner({
  key: ACCESS_SECRET,
  expiresIn: ACCESS_TOKEN_DURATION,
});
const signShortRefreshJWT = createSigner({
  key: REFRESH_SECRET,
  expiresIn: REFRESH_TOKEN_SHORT_DURATION,
});
const signLongRefreshJWT = createSigner({
  key: REFRESH_SECRET,
  expiresIn: REFRESH_TOKEN_LONG_DURATION,
});

const _verifyAccessJWT = createVerifier({
  key: ACCESS_SECRET,
});
export function verifyAccessJWT<TokenType>(
  token: string | Buffer,
): TokenType | null {
  try {
    return _verifyAccessJWT(token);
  } catch (error) {
    return null;
  }
}
const _verifyRefreshJWT = createVerifier({
  key: REFRESH_SECRET,
});
export function verifyRefreshJWT<TokenType>(
  token: string | Buffer,
): TokenType | null {
  try {
    return _verifyRefreshJWT(token);
  } catch (error) {
    return null;
  }
}

const _decodeAccessJWT = createDecoder();
export function decodeAccessJWT<TokenType>(
  token: string | Buffer,
): TokenType | null {
  try {
    return _decodeAccessJWT(token);
  } catch (error) {
    return null;
  }
}
const _verifyExpiredRefreshJWT = createVerifier({
  key: REFRESH_SECRET,
  ignoreExpiration: true,
});
/** Checks the signature only: for tokens that may have expired */
export function verifyExpiredRefreshJWT<TokenType>(
  token: string | Buffer,
): TokenType | null {
  try {
    return _verifyExpiredRefreshJWT(token);
  } catch (error) {
    return null;
  }
}

export function generateTokens(input: {
  userId: string;
  sessionId: string;
  refreshCode: string;
  rememberSession: boolean;
}) {
  const accessToken = signAccessJWT({
    uid: input.userId,
    sid: input.sessionId,
  } as AccessTokenPayload);

  let refreshToken: string;

  if (input.rememberSession) {
    refreshToken = signLongRefreshJWT({
      sid: input.sessionId,
      rfc: input.refreshCode,
      rms: input.rememberSession,
    } as RefreshTokenPayload);
  } else {
    refreshToken = signShortRefreshJWT({
      sid: input.sessionId,
      rfc: input.refreshCode,
      rms: input.rememberSession,
    } as RefreshTokenPayload);
  }

  return {
    accessToken,
    refreshToken,
  };
}
