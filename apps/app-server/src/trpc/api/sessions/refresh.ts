import { SessionModel } from '@deeplib/db';
import type { RefreshTokenPayload } from '@deeplib/misc';
import { equalUint8Arrays } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { createHash } from 'crypto';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { publicProcedure } from 'src/trpc/helpers';
import { verifyExpiredRefreshJWT, verifyRefreshJWT } from 'src/utils/jwt';
import { generateSessionValues, issueSessionCookies } from 'src/utils/sessions';
import { z } from 'zod';

// `attempt` is a random text the browser keeps until it has stored the answer:
// asking again with it gives the same answer. Older copies of the app send none
const baseProcedure = publicProcedure.input(
  z.object({ attempt: z.string().min(16).max(64) }).optional(),
);

const ROTATION_GRACE_SECONDS = 30;

export const refreshProcedure = once(() => baseProcedure.mutation(refresh));

export async function refresh({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  // Check if loggedIn cookie exists

  if (ctx.req.cookies.loggedIn == null) {
    throw new TRPCError({
      message: 'User not logged in.',
      code: 'UNAUTHORIZED',
    });
  }

  // Check if refresh token exists

  if (ctx.req.cookies.refreshToken == null) {
    throw new TRPCError({
      message: 'No refresh token received.',
      code: 'UNAUTHORIZED',
    });
  }

  // Verify JWT

  let jwtPayload = verifyRefreshJWT<RefreshTokenPayload>(
    ctx.req.cookies.refreshToken,
  );

  if (jwtPayload == null) {
    // Only a token that this server signed may end its session
    jwtPayload = verifyExpiredRefreshJWT<RefreshTokenPayload>(
      ctx.req.cookies.refreshToken,
    );

    if (jwtPayload != null) {
      await ctx.dataAbstraction.patch('session', jwtPayload.sid, {
        invalidated: true,
      });
    }

    throw new TRPCError({
      message: 'Invalid refresh token.',
      code: 'UNAUTHORIZED',
    });
  }

  const attemptHash =
    input == null
      ? undefined
      : createHash('sha256').update(input.attempt).digest();

  // The answer to this very attempt was lost, or never stored: give it again.
  // A copy of the cookie alone is of no use here
  if (attemptHash != null) {
    const retried = await _findRetried(jwtPayload, attemptHash);

    if (retried != null) {
      issueSessionCookies({
        userId: retried.user_id,
        sessionId: retried.id,
        refreshCode: retried.refresh_code,
        rememberSession: jwtPayload.rms,
        reply: ctx.res,
      });

      return {
        oldSessionKey: retried.previous_encryption_key,
        newSessionKey: retried.encryption_key,
      };
    }
  }

  // Get session data

  const session = await SessionModel.query()
    .where('refresh_code', jwtPayload.rfc)
    .first();

  // Check if session is valid

  const rotatedKey = `refresh-code-rotated:${jwtPayload.rfc}`;

  // A token this server signed, whose code was replaced long enough ago, is a
  // copy someone kept: whoever holds the newer one is not to be trusted either,
  // so the session ends. (Just replaced is two requests that crossed.)
  if (session == null && (await ctx.rateLimits.peek(rotatedKey)).count === 0) {
    await ctx.dataAbstraction.patch('session', jwtPayload.sid, {
      invalidated: true,
    });
  }

  if (
    session == null ||
    session.invalidated ||
    new Date() > session.expiration_date
  ) {
    throw new TRPCError({
      message: 'Session was invalidated.',
      code: 'UNAUTHORIZED',
    });
  }

  await ctx.rateLimits.hit(rotatedKey, ROTATION_GRACE_SECONDS);

  const { sessionKey: newSessionKey } = await generateSessionValues({
    sessionId: session.id,
    userId: session.user_id,
    rememberSession: jwtPayload.rms,
    reply: ctx.res,
    replaced:
      attemptHash == null
        ? undefined
        : {
            refreshCode: session.refresh_code,
            encryptionKey: session.encryption_key,
            attemptHash,
          },
  });

  return {
    oldSessionKey: session.encryption_key,
    newSessionKey,
  };
}

/** The session whose last refresh was asked for by this attempt, if still good. */
async function _findRetried(
  token: RefreshTokenPayload,
  attemptHash: Uint8Array,
) {
  const session = await SessionModel.query().findById(token.sid);
  const previousKey = session?.previous_encryption_key;

  if (
    session == null ||
    previousKey == null ||
    session.invalidated ||
    new Date() > session.expiration_date ||
    session.refresh_attempt_hash == null ||
    !equalUint8Arrays(session.refresh_attempt_hash, attemptHash) ||
    // With the code from before the answer, or the one it brought
    ![session.refresh_code, session.previous_refresh_code].includes(token.rfc)
  ) {
    return undefined;
  }

  return { ...session, previous_encryption_key: previousKey };
}
