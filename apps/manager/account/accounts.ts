/**
 * What the account CLI does to the database. Everything that makes or checks an
 * account is the client's and the server's own code; only test identities are
 * reachable (see `findAccount`).
 */
import path from 'node:path';

import type { AppDataAbstraction } from '@deeplib/data';
import { decryptUserEmail, deleteUser, hashUserEmail } from '@deeplib/data';
import { getMigrationStatus } from '@deeplib/data/src/migrate';
import { UserModel } from '@deeplib/db';
import { w3cEmailRegex } from '@stdlib/misc';
import type { Knex } from 'knex';

import {
  decryptUserRehashedLoginHash,
  derivePasswordValues,
} from '../../app-server/src/utils/crypto';
import { invalidateAllSessions } from '../../app-server/src/utils/sessions';
import {
  assertCorrectUserPassword,
  registerUser,
  userRegistrationSchema,
  verifiedEmailPatch,
} from '../../app-server/src/utils/users';
import { browserRegistration, browserUserValues } from './browser';
import { isReservedEmail, MIN_PASSWORD_LENGTH } from './target';

// The same from this folder and from the bundle's (main.ts), one level under the app
const MIGRATIONS = path.resolve(
  __dirname,
  '../../../packages/@deeplib/data/migrations',
);

/** A reason to tell the person, not a fault of the program */
export class Refused extends Error {
  name = 'Refused';
}

/**
 * Why this checkout and these variables may not be used on this database, or
 * null. Wrong keys would make accounts nobody can sign in to, silently: they are
 * tried on accounts the app itself made. Reads only.
 */
export async function databaseProblem(knex: Knex) {
  // Throws if the database is ahead of this checkout
  const { pending } = await getMigrationStatus(knex, MIGRATIONS);

  if (pending.length > 0) {
    return `the database lacks ${pending.length} migration(s) of this checkout: run from the commit that is deployed, or migrate first`;
  }

  const rows: {
    encrypted_email: Buffer;
    email_hash: Buffer;
    encrypted_rehashed_login_hash: Buffer;
  }[] = await knex('users')
    .where({ email_verified: true, is_canary: false })
    .orderBy('creation_date', 'desc')
    .limit(20)
    .select('encrypted_email', 'email_hash', 'encrypted_rehashed_login_hash');

  const readable = (row: (typeof rows)[number]) => {
    try {
      const email = decryptUserEmail(row.encrypted_email);

      decryptUserRehashedLoginHash(row.encrypted_rehashed_login_hash);

      return Buffer.from(hashUserEmail(email)).equals(row.email_hash);
    } catch {
      return false;
    }
  };

  // Nothing to try them on in an empty database
  if (rows.length > 0 && !rows.some(readable)) {
    return 'the keys of this env file do not read the accounts of this database (USER_EMAIL_* and USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY)';
  }

  return null;
}

const userByEmail = (
  email: string,
  trx?: Parameters<typeof UserModel.query>[0],
) =>
  UserModel.query(trx)
    .where('email_hash', Buffer.from(hashUserEmail(email)))
    .first();

/** The account of a test identity made this way. Every other one is refused. */
export async function findAccount(email: string) {
  if (!isReservedEmail(email)) {
    throw new Refused(
      'Only addresses no mail can reach (*.invalid, *.test, *.example, example.com) are managed here.',
    );
  }

  const user = await userByEmail(email);

  if (user == null) {
    throw new Refused('No account has that email.');
  }

  if (!user.is_canary) {
    throw new Refused(
      'That account is not flagged as a test identity: it is not managed here.',
    );
  }

  return user;
}

/**
 * A verified test identity with everything a registration makes, stored by the
 * code the server runs for one, in one transaction. No mail is sent.
 */
export async function createAccount(
  dataAbstraction: AppDataAbstraction,
  input: { email: string; password: string },
) {
  const { email, password } = input;

  // What the sign-in form takes, on a domain without mailboxes
  if (!w3cEmailRegex.test(email) || !isReservedEmail(email)) {
    throw new Refused(
      'Use an address no mail can reach: *.invalid, *.test, *.example or example.com.',
    );
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Refused(
      `A password needs ${MIN_PASSWORD_LENGTH} characters or more.`,
    );
  }

  const registration = await browserRegistration(email, password);

  // Checked as the server checks what a browser sends
  const values = userRegistrationSchema().parse(registration.values);

  await dataAbstraction.transaction(async (dtrx) => {
    // `registerUser` replaces whoever has the address
    if ((await userByEmail(email, dtrx.trx)) != null) {
      throw new Refused('An account already has that email.');
    }

    await registerUser({
      dataAbstraction,
      ...values,

      email,
      ip: '',
      userAgent: '',
      passwordValues: derivePasswordValues({
        password: registration.loginHash,
      }),

      dtrx,
    });

    // In the same transaction: it never counts as a person, not for a moment
    await UserModel.query(dtrx.trx)
      .findById(values.userId)
      .patch({ ...verifiedEmailPatch(), is_canary: true });
  });

  return { userId: values.userId };
}

/** Whether the server would take this password, derived as the sign-in form does */
export async function passwordSignsIn(email: string, password: string) {
  const user = await findAccount(email);
  const { loginHash } = await browserUserValues(email, password);

  try {
    await assertCorrectUserPassword({ userId: user.id, loginHash });
  } catch (error) {
    if ((error as Error).message === 'Password is incorrect.') {
      return false;
    }

    throw error;
  }

  return true;
}

export async function listAccounts() {
  const users = await UserModel.query()
    .where('is_canary', true)
    .orderBy('creation_date')
    .select('id', 'encrypted_email', 'creation_date');

  return users.map((user) => {
    const email = decryptUserEmail(user.encrypted_email);

    return {
      id: user.id,
      createdAt: user.creation_date,
      // Flagged by hand on a real address: somebody's, so not shown
      email: isReservedEmail(email) ? email : null,
    };
  });
}

export async function describeAccount(knex: Knex, email: string) {
  const user = await findAccount(email);

  const count = async (query: Knex.QueryBuilder) =>
    Number(((await query.count('* as n')) as { n: string }[])[0].n);

  return {
    id: user.id,
    email,
    createdAt: user.creation_date,
    verified: user.email_verified,
    twoFactor: user.two_factor_auth_enabled,
    plan: user.plan,
    sessions: await count(
      knex('sessions')
        .where('user_id', user.id)
        .whereNot('invalidated', true)
        .where('expiration_date', '>', new Date()),
    ),
    groups: await count(knex('group_members').where('user_id', user.id)),
  };
}

export async function signOut(
  dataAbstraction: AppDataAbstraction,
  email: string,
) {
  const user = await findAccount(email);

  await dataAbstraction.transaction(async (dtrx) => {
    await invalidateAllSessions(dataAbstraction, user.id, { dtrx });
  });
}

export async function deleteAccount(
  dataAbstraction: AppDataAbstraction,
  email: string,
) {
  const user = await findAccount(email);

  // Billing is not this tool's to cancel
  if (user.customer_id != null) {
    throw new Refused(
      'It has a Stripe customer: delete it with the manager (`delete-user`).',
    );
  }

  await deleteUser(dataAbstraction, user.id);
}
