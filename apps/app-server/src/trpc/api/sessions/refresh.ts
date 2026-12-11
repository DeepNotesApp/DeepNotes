import { SessionModel } from '@deeplib/db';
import type { RefreshTokenPayload } from '@deeplib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { publicProcedure } from 'src/trpc/helpers';
import { verifyExpiredRefreshJWT, verifyRefreshJWT } from 'src/utils/jwt';
import { generateSessionValues } from 'src/utils/sessions';

const baseProcedure = publicProcedure;

const ROTATION_GRACE_SECONDS = 30;

export const refreshProcedure = once(() => baseProcedure.mutation(refresh));

export async function refresh({
  ctx,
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
  });

  return {
    oldSessionKey: session.encryption_key,
    newSessionKey,
  };
}
