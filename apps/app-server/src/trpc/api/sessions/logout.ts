import type { RefreshTokenPayload } from '@deeplib/misc';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { optionalAuthProcedure } from 'src/trpc/helpers';
import { clearCookies } from 'src/utils/cookies';
import { verifyExpiredRefreshJWT } from 'src/utils/jwt';

export const logoutProcedure = once(() =>
  optionalAuthProcedure.mutation(logout),
);

export async function logout({
  ctx,
}: InferProcedureOpts<typeof optionalAuthProcedure>) {
  // Invalidate session. An expired access token names none: the refresh token,
  // expired or not, still does (only its signature is checked)

  const sessionId =
    ctx.sessionId ??
    verifyExpiredRefreshJWT<RefreshTokenPayload>(
      ctx.req.cookies.refreshToken ?? '',
    )?.sid;

  if (sessionId != null) {
    await ctx.dataAbstraction.patch('session', sessionId, {
      invalidated: true,
    });
  }

  // Clear cookies

  clearCookies(ctx.res);
}
