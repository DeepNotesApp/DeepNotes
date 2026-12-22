/**
 * The commands, once their values are known: the menu asks for them, the command
 * line passes them. Each confirms through the context before it writes.
 */
import { closeSync, openSync, unlinkSync, writeSync } from 'node:fs';

import type { AppDataAbstraction } from '@deeplib/data';
import type { Knex } from 'knex';

import {
  createAccount,
  deleteAccount,
  describeAccount,
  findAccount,
  listAccounts,
  passwordSignsIn,
  Refused,
  signOut,
} from './accounts';
import { newPassword, newTestEmail } from './target';

export interface Context {
  knex: Knex;
  dataAbstraction: AppDataAbstraction;
  /** Asked before a write. False changes nothing. */
  confirm(question: string): Promise<boolean>;
  /** The same for what cannot be taken back: the account's email, again */
  confirmEmail(email: string, warning: string): Promise<boolean>;
}

/** Where a new account's password comes from, and where it goes */
export type NewPassword =
  /** Somebody has it already */
  | { from: 'given'; value: () => Promise<string> }
  /** Made here, into a new file: seen by nobody */
  | { from: 'file'; path: string }
  /** Made here and printed once, for a person at a terminal */
  | { from: 'shown' };

const day = (date: Date) => date.toISOString().slice(0, 10);

/** Before the account is made, so no account can lose its password */
function writePasswordFile(path: string, password: string) {
  let descriptor;

  try {
    // Never over another file: it may hold the password of another account
    descriptor = openSync(path, 'wx', 0o600);
  } catch (error) {
    throw new Refused(
      `The password file cannot be made (${
        (error as NodeJS.ErrnoException).code
      }).`,
    );
  }

  writeSync(descriptor, password);
  closeSync(descriptor);
}

export async function createAction(
  context: Context,
  input: { email: string; password: NewPassword },
) {
  const email = input.email.toLowerCase() || newTestEmail();
  const { password } = input;

  if (!(await context.confirm(`Create ${email}?`))) {
    return;
  }

  const value =
    password.from === 'given' ? await password.value() : newPassword();

  if (password.from === 'file') {
    writePasswordFile(password.path, value);
  }

  try {
    const { userId } = await createAccount(context.dataAbstraction, {
      email,
      password: value,
    });

    console.log(`Created ${email} (${userId}), verified, a test identity.`);
  } catch (error) {
    if (password.from === 'file') {
      unlinkSync(password.path);
    }

    throw error;
  }

  // Tried as a sign-in would be, from what is now stored
  if (!(await passwordSignsIn(email, value))) {
    throw new Error('The account was made, but its password does not sign in.');
  }

  console.log('Its password signs in. No mail was sent.');

  if (password.from === 'file') {
    console.log(
      `Password written to ${password.path}: delete it once it is stored.`,
    );
  } else if (password.from === 'shown') {
    console.log(`\n  Password: ${value}\n\n  Shown only now.`);
  }
}

export async function listAction() {
  const accounts = await listAccounts();

  for (const account of accounts) {
    console.log(
      `  ${day(account.createdAt)}  ${account.id}  ${
        account.email ?? '(a real address: not managed here)'
      }`,
    );
  }

  console.log(`${accounts.length} test account(s).`);
}

export async function showAction(context: Context, email: string) {
  const account = await describeAccount(context.knex, email);

  console.log(`  email:      ${account.email}`);
  console.log(`  id:         ${account.id}`);
  console.log(`  created:    ${day(account.createdAt)}`);
  console.log(`  verified:   ${account.verified ? 'yes' : 'no'}`);
  console.log(`  two-factor: ${account.twoFactor ? 'yes' : 'no'}`);
  console.log(`  plan:       ${account.plan}`);
  console.log(`  sessions:   ${account.sessions}`);
  console.log(`  groups:     ${account.groups}`);
}

export async function checkAction(email: string, password: string) {
  if (!(await passwordSignsIn(email, password))) {
    throw new Refused('That password does not sign in.');
  }

  console.log('That password signs in.');
}

export async function signOutAction(context: Context, email: string) {
  // Refused before anything is asked
  await findAccount(email);

  if (!(await context.confirm(`Sign ${email} out of every device?`))) {
    return;
  }

  await signOut(context.dataAbstraction, email);
  console.log('Every session ended.');
}

/** True when the account is gone */
export async function deleteAction(context: Context, email: string) {
  await findAccount(email);

  if (
    !(await context.confirmEmail(
      email,
      'This cannot be undone: the account and its notes are deleted.',
    ))
  ) {
    return false;
  }

  await deleteAccount(context.dataAbstraction, email);
  console.log(`Deleted ${email} and its data.`);

  return true;
}
