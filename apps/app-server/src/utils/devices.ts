import { hashUserEmail } from '@deeplib/data';
import { DeviceModel, UserModel } from '@deeplib/db';
import type { DataTransaction } from '@stdlib/data';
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
