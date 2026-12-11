import { hashUserEmail } from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import { cipherContext } from '@deeplib/misc';
import {
  createPrivateKeyring,
  createSymmetricKeyring,
  getPasswordHashValues,
} from '@stdlib/crypto';
import type { DataTransaction } from '@stdlib/data';
import { required, w3cEmailRegex } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import sodium from 'libsodium-wrappers-sumo';
import { once } from 'lodash';
import { nanoid } from 'nanoid';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { publicProcedure } from 'src/trpc/helpers';
import type { Attempt } from 'src/utils/attempts';
import { useAuthenticatorToken } from 'src/utils/authenticator';
import { getClientIp, ipLimitKey } from 'src/utils/client-ip';
import {
  decryptRecoveryCodes,
  decryptUserAuthenticatorSecret,
  decryptUserRehashedLoginHash,
  derivePasswordValues,
  encryptRecoveryCodes,
  verifyRecoveryCode,
} from 'src/utils/crypto';
import {
  getUserDevice,
  isKnownDevice,
  isTrustedDevice,
  trustDevice,
} from 'src/utils/devices';
import { emailSubject, withMailCooldown } from 'src/utils/email-cooldown';
import { generateSessionValues } from 'src/utils/sessions';
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

import { sendRegistrationEmail } from '../users/account/register';
import { reserveLoginAttempt } from './login-attempts';

const baseProcedure = publicProcedure.input(
  z.object({
    email: z
      .string()
      .regex(w3cEmailRegex)
      .transform((email) =>
        (process.env.EMAIL_CASE_SENSITIVITY_EXCEPTIONS ?? '')
          .split(';')
          .includes(email)
          ? email
          : email.toLowerCase(),
      ),
    loginHash: valueBytes(),
    // Derived from the address with its capital letters, which only matters for
    // the accounts listed in EMAIL_CASE_SENSITIVITY_EXCEPTIONS
    caseSensitiveLoginHash: valueBytes().optional(),
    rememberSession: z.boolean(),

    authenticatorToken: z.string().optional(),
    rememberDevice: z.boolean().optional(),

    recoveryCode: z
      .string()
      .regex(/^[a-f0-9]{32}$/)
      .optional(),
  }),
);

export const loginProcedure = once(() => baseProcedure.mutation(login));

export async function login(
  opts: InferProcedureOpts<typeof baseProcedure>,
): Promise<Awaited<ReturnType<typeof _login>>> {
  // Counted first (and atomically), so that guesses sent at once all count

  const attempt = await reserveLoginAttempt({
    limits: opts.ctx.rateLimits,

    ip: ipLimitKey(getClientIp(opts.ctx.req)),
    email: opts.input.email,

    isKnownDevice: () =>
      isKnownDevice({
        email: opts.input.email,
        ip: getClientIp(opts.ctx.req),
        userAgent: opts.ctx.req.headers['user-agent'] ?? '',
      }),
  });

  try {
    return await _login(opts, attempt);
  } finally {
    // Whatever was not a wrong guess (a login, a missing two-factor code, an
    // unverified address, an error of ours) is not held against the sender
    await attempt.settle();
  }
}

async function _login(
  { ctx, input }: InferProcedureOpts<typeof baseProcedure>,
  attempt: Attempt,
) {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // Get user data

    const user = await UserModel.query(dtrx.trx)
      .where('email_hash', Buffer.from(hashUserEmail(input.email)))
      .where((builder) =>
        builder
          .where('email_verified', true)
          .orWhere('email_verification_expiration_date', '>', new Date()),
      )
      .select(
        'users.id',

        'users.email_verified',
        'users.email_verification_code',

        'users.encrypted_rehashed_login_hash',

        'users.public_keyring',
        'users.encrypted_private_keyring',
        'users.encrypted_symmetric_keyring',

        'users.two_factor_auth_enabled',
        'users.encrypted_authenticator_secret',
        'users.encrypted_recovery_codes',

        'users.personal_group_id',
      )
      .first();

    if (user == null) {
      attempt.keep();

      // As long as checking a password takes, or the time tells who has an
      // account
      derivePasswordValues({ password: input.loginHash });

      throw new TRPCError({
        message: 'Incorrect email or password.',
        code: 'UNAUTHORIZED',
      });
    }

    // Assert correct password

    const passwordHashValues = getPasswordHashValues(
      decryptUserRehashedLoginHash(user.encrypted_rehashed_login_hash),
    );

    const checkLoginHash = (loginHash: Uint8Array) => {
      const passwordValues = derivePasswordValues({
        password: loginHash,
        salt: passwordHashValues.saltBytes,
      });

      return {
        passwordValues,
        isCorrect: sodium.memcmp(
          passwordValues.hash,
          passwordHashValues.hashBytes,
        ),
      };
    };

    let { passwordValues, isCorrect } = checkLoginHash(input.loginHash);

    let usedCaseSensitiveLoginHash = false;

    // The address only still has capital letters if it's one of the exceptions

    if (
      !isCorrect &&
      input.caseSensitiveLoginHash != null &&
      input.email !== input.email.toLowerCase()
    ) {
      ({ passwordValues, isCorrect } = checkLoginHash(
        input.caseSensitiveLoginHash,
      ));

      usedCaseSensitiveLoginHash = isCorrect;
    }

    if (!isCorrect) {
      attempt.keep();

      throw new TRPCError({
        message: 'Incorrect email or password.',
        code: 'UNAUTHORIZED',
      });
    }

    // Check if email is verified

    if (!user.email_verified) {
      await withMailCooldown(ctx.rateLimits, emailSubject(input.email), () =>
        sendRegistrationEmail({
          email: input.email,
          emailVerificationCode: user.email_verification_code,
        }),
      );

      throw new TRPCError({
        message: 'Email awaiting verification. New email sent.',
        code: 'UNAUTHORIZED',
      });
    }

    // Get user device

    const device = await getUserDevice({
      ip: getClientIp(ctx.req),
      userAgent: ctx.req.headers['user-agent'] ?? '',
      userId: user.id,

      dtrx,
    });

    // Check two-factor authentication

    if (user.two_factor_auth_enabled) {
      await _checkTwoFactorAuth({
        ctx,

        attempt,

        user,

        authenticatorToken: input.authenticatorToken,
        recoveryCode: input.recoveryCode,
        rememberDevice: input.rememberDevice,

        dtrx,
      });
    }

    // Generate session

    const sessionId = nanoid();

    const { sessionKey } = await generateSessionValues({
      sessionId,
      userId: user.id,
      deviceId: device.id,
      rememberSession: input.rememberSession,
      reply: ctx.res,
      dtrx,
    });

    // Return session values

    return {
      userId: user.id,
      sessionId,

      sessionKey,

      usedCaseSensitiveLoginHash,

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
  });
}

async function _checkTwoFactorAuth(input: {
  ctx: InferProcedureOpts<typeof baseProcedure>['ctx'];

  authenticatorToken?: string;
  recoveryCode?: string;

  rememberDevice?: boolean;

  user: UserModel;

  attempt: Attempt;

  dtrx: DataTransaction;
}) {
  const { ctx, user, dtrx } = input;

  if (await isTrustedDevice({ req: ctx.req, userId: user.id, dtrx })) {
    return;
  }

  if (input.authenticatorToken != null) {
    // Check authenticator token

    if (
      await useAuthenticatorToken({
        limits: ctx.rateLimits,
        userId: user.id,
        token: input.authenticatorToken,
        secret: decryptUserAuthenticatorSecret(
          required(
            user.encrypted_authenticator_secret,
            'the authenticator secret of a user with two-factor authentication',
          ),
        ),
      })
    ) {
      if (input.rememberDevice) {
        await trustDevice({
          req: ctx.req,
          res: ctx.res,
          userId: user.id,
          dtrx,
        });
      }

      return;
    } else {
      input.attempt.keep();

      throw new TRPCError({
        message: 'Invalid authenticator token.',
        code: 'UNAUTHORIZED',
      });
    }
  } else if (input.recoveryCode != null) {
    // Check recovery code

    if (input.user.encrypted_recovery_codes != null) {
      const recoveryCodes = decryptRecoveryCodes(
        input.user.encrypted_recovery_codes,
      );

      for (let i = 0; i < recoveryCodes.length; i++) {
        if (verifyRecoveryCode(input.recoveryCode, recoveryCodes[i])) {
          recoveryCodes.splice(i, 1);

          await input.user.$query(input.dtrx.trx).patch({
            encrypted_recovery_codes: encryptRecoveryCodes(recoveryCodes),
          });

          return;
        }
      }
    }

    input.attempt.keep();

    throw new TRPCError({
      message: 'Invalid recovery code.',
      code: 'UNAUTHORIZED',
    });
  }

  throw new TRPCError({
    message: 'Requires two-factor authentication.',
    code: 'UNAUTHORIZED',
  });
}
