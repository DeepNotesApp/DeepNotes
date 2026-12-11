import { hashUserEmail } from '@deeplib/data';
import { DeviceModel, UserModel } from '@deeplib/db';
import type { DataTransaction } from '@stdlib/data';
import { nanoidToBytes } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { nanoid } from 'nanoid';
import type { RequestLike, ResponseLike } from 'src/trpc/build-context';
import { setCookie } from 'src/utils/cookies';
import { getDeviceHash } from 'src/utils/crypto';

export async function getUserDevice(input: {
  ip: string;
  userAgent: string;
  userId: string;

  dtrx?: DataTransaction;
}) {
  const deviceHash = getDeviceHash({
    ip: input.ip,
    userAgent: input.userAgent,
    userId: input.userId,
  });

  let device = await DeviceModel.query()
    .where('user_id', input.userId)
    .where('hash', deviceHash)
    .first();

  if (device == null) {
    device = await DeviceModel.query(input.dtrx?.trx).insert({
      user_id: input.userId,
      hash: deviceHash,
    });
  }

  return device;
}

/** Whether this browser, from this address, has signed in to the account */
export async function isKnownDevice(input: {
  email: string;
  ip: string;
  userAgent: string;
}) {
  const user = await UserModel.query()
    .where('email_hash', Buffer.from(hashUserEmail(input.email)))
    .select('id')
    .first();

  if (user == null) {
    return false;
  }

  const device = await DeviceModel.query()
    .where('user_id', user.id)
    .where(
      'hash',
      getDeviceHash({
        ip: input.ip,
        userAgent: input.userAgent,
        userId: user.id,
      }),
    )
    .first();

  return device != null;
}

// A browser the user chose to trust holds a random token in a cookie: its
// address and name, which `getUserDevice` goes by, can be guessed
const TRUSTED_DEVICE_COOKIE = 'trustedDevice';
const TRUSTED_DEVICE_MS = 365 * 24 * 60 * 60 * 1000;

const hashDeviceToken = (token: string, userId: string) =>
  Buffer.from(
    sodium.crypto_generichash(16, `token ${token}`, nanoidToBytes(userId)),
  );

/** Whether this browser may sign in without the second factor */
export async function isTrustedDevice(input: {
  req: RequestLike;
  userId: string;
  dtrx?: DataTransaction;
}) {
  const token = input.req.cookies[TRUSTED_DEVICE_COOKIE];

  if (token == null) {
    return false;
  }

  const device = await DeviceModel.query(input.dtrx?.trx)
    .where('user_id', input.userId)
    .where('hash', hashDeviceToken(token, input.userId))
    .where('trusted', true)
    .first();

  return device != null;
}

export async function trustDevice(input: {
  req: RequestLike;
  res: ResponseLike;
  userId: string;
  dtrx?: DataTransaction;
}) {
  // One token for every account that trusts this browser
  const token = input.req.cookies[TRUSTED_DEVICE_COOKIE] ?? nanoid(43);

  await DeviceModel.query(input.dtrx?.trx).insert({
    user_id: input.userId,
    hash: hashDeviceToken(token, input.userId),
    trusted: true,
  });

  setCookie(input.res, TRUSTED_DEVICE_COOKIE, token, {
    expires: new Date(Date.now() + TRUSTED_DEVICE_MS),
  });
}

export async function forgetTrustedDevicesOf(
  userId: string,
  params?: { dtrx?: DataTransaction },
) {
  await DeviceModel.query(params?.dtrx?.trx)
    .where('user_id', userId)
    .where('trusted', true)
    .patch({ trusted: false });
}
