import { consumeRateLimit } from '@deeplib/data';
import { cipherContext } from '@deeplib/misc';
import {
  createPrivateKeyring,
  createSymmetricKeyring,
  wrapSymmetricKey,
} from '@stdlib/crypto';
import { TRPCError } from '@trpc/server';
import sodium from 'libsodium-wrappers-sumo';
import { once } from 'lodash';
import { nanoid } from 'nanoid';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { publicProcedure } from 'src/trpc/helpers';
import { getClientIp } from 'src/utils/client-ip';
import { getUserDevice } from 'src/utils/devices';
import { generateSessionValues } from 'src/utils/sessions';
import { registerUser, userRegistrationSchema } from 'src/utils/users';

export const DEMO_ACCOUNTS_PER_IP = 20;
export const DEMO_ACCOUNTS_WINDOW_SECONDS = 60 * 60;

const baseProcedure = publicProcedure.input(userRegistrationSchema());

export const startDemoProcedure = once(() => baseProcedure.mutation(startDemo));

export async function startDemo({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  // Anyone can start a demo without signing in, so it is limited by address

  if (
    !(await consumeRateLimit(
      ctx.rateLimits,
      `demo-accounts:${getClientIp(ctx.req)}`,
      DEMO_ACCOUNTS_PER_IP,
      DEMO_ACCOUNTS_WINDOW_SECONDS,
    ))
  ) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message:
        'Too many demos were started from your network. Try again later.',
    });
  }

  // Generate random password values

  const passwordValues = {
    hash: sodium.randombytes_buf(64),
    key: wrapSymmetricKey(sodium.randombytes_buf(32)),
    salt: new Uint8Array(sodium.randombytes_buf(16)),
  };

  // Register the demo account

  const user = await registerUser({
    ...input,

    demo: true,

    ip: getClientIp(ctx.req),
    userAgent: ctx.req.headers['user-agent'] ?? '',

    email: `demo-${nanoid()}`,

    passwordValues,
  });

  // Get the user's device

  const device = await getUserDevice({
    ip: getClientIp(ctx.req),
    userAgent: ctx.req.headers['user-agent'] ?? '',
    userId: user.id,
  });

  // Generate a new session

  const sessionId = nanoid();

  const { sessionKey } = await generateSessionValues({
    sessionId,
    userId: user.id,
    deviceId: device.id,
    rememberSession: false,
    reply: ctx.res,
  });

  // Return session values

  return {
    userId: user.id,
    sessionId,

    sessionKey,

    personalGroupId: user.personal_group_id,

    publicKeyring: user.public_keyring,
    encryptedPrivateKeyring: createPrivateKeyring(
      user.encrypted_private_keyring,
    ).unwrapSymmetric(passwordValues.key, {
      associatedData: cipherContext('UserEncryptedPrivateKeyring', {
        userId: user.id,
      }),
    }).wrappedValue,
    encryptedSymmetricKeyring: createSymmetricKeyring(
      user.encrypted_symmetric_keyring,
    ).unwrapSymmetric(passwordValues.key, {
      associatedData: cipherContext('UserEncryptedSymmetricKeyring', {
        userId: user.id,
      }),
    }).wrappedValue,
  };
}
