import type { AppDataAbstraction } from '@deeplib/data';
import { SessionModel } from '@deeplib/db';
import type { DataTransaction } from '@stdlib/data';
import { addDays } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { nanoid } from 'nanoid';
import type { ResponseLike } from 'src/trpc/build-context';

import { setCookies } from '../utils/cookies';
import { forgetTrustedDevicesOf } from '../utils/devices';
import { generateTokens } from '../utils/jwt';

export async function generateSessionValues(input: {
  sessionId: string;
  userId: string;
  deviceId?: string;
  rememberSession: boolean;
  reply: ResponseLike;
  dtrx?: DataTransaction;

  /** What a refresh replaces, kept in case its answer is lost */
  replaced?: {
    refreshCode: string;
    encryptionKey: Uint8Array;
    attemptHash: Uint8Array;
  };
}) {
  // Generate session values

  const sessionKey = sodium.crypto_aead_xchacha20poly1305_ietf_keygen();
  const refreshCode = nanoid();

  // Update session in database

  if (input.deviceId != null) {
    await SessionModel.query(input.dtrx?.trx).insert({
      id: input.sessionId,

      user_id: input.userId,
      device_id: input.deviceId,

      encryption_key: sessionKey,
      refresh_code: refreshCode,

      expiration_date: addDays(new Date(), 7),
    });
  } else {
    await SessionModel.query(input.dtrx?.trx)
      .findById(input.sessionId)
      .patch({
        encryption_key: sessionKey,
        refresh_code: refreshCode,

        previous_refresh_code: input.replaced?.refreshCode ?? null,
        previous_encryption_key: input.replaced?.encryptionKey ?? null,
        refresh_attempt_hash: input.replaced?.attemptHash ?? null,

        last_refresh_date: new Date(),
        expiration_date: addDays(new Date(), 7),
      });
  }

  issueSessionCookies({
    userId: input.userId,
    sessionId: input.sessionId,
    refreshCode,
    rememberSession: input.rememberSession,
    reply: input.reply,
  });

  return {
    sessionId: input.sessionId,

    sessionKey,
    refreshCode,
  };
}

/** Sets the cookies of a session, with the refresh code it now has. */
export function issueSessionCookies(input: {
  userId: string;
  sessionId: string;
  refreshCode: string;
  rememberSession: boolean;
  reply: ResponseLike;
}) {
  const tokens = generateTokens({
    userId: input.userId,
    sessionId: input.sessionId,
    refreshCode: input.refreshCode,
    rememberSession: input.rememberSession,
  });

  setCookies({
    reply: input.reply,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    rememberSession: input.rememberSession,
  });
}

export async function invalidateAllSessions(
  dataAbstraction: AppDataAbstraction,
  userId: string,
  params?: { dtrx?: DataTransaction },
) {
  // This is done when the password changes or may be known to someone else
  await forgetTrustedDevicesOf(userId, params);

  const sessions = await SessionModel.query(params?.dtrx?.trx)
    .where('user_id', userId)
    .whereNot('invalidated', true)
    .select('id');

  await Promise.all(
    sessions.map((session) =>
      dataAbstraction.patch(
        'session',
        session.id,
        { invalidated: true },
        { dtrx: params?.dtrx },
      ),
    ),
  );
}
