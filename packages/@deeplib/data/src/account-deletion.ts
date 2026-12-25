import { AccountDeletionModel, SessionModel, UserModel } from '@deeplib/db';
import { sha256 } from '@stdlib/crypto';

import { deleteUser, DeleteUserError } from './delete-user';
import { decryptUserEmail } from './emails';
import type { WithUserLock } from './jobs';
import type { AppDataAbstraction } from './utils';

/**
 * Deleting an account by mail, for who cannot log in. Whoever reads the mailbox
 * can ask for it, so it waits, and using the account cancels it: that needs the
 * password, which the mailbox does not give.
 */

/** How long the account is kept after its deletion was confirmed */
export const ACCOUNT_DELETION_WAIT_DAYS = 7;

/** A code opens its account's deletion, so the database never holds it */
export const hashDeletionCode = (code: string) => Buffer.from(sha256(code));

export type AccountDeletionOutcome =
  | 'deleted'
  /** Kept, because someone was logged in after the confirmation */
  | 'used'
  /** Kept, because a group with other members would be left without an owner */
  | 'only-owner';

interface Options {
  /** Must throw if the customer may still exist: the account is then kept */
  deleteCustomer: (customerId: string) => Promise<unknown>;
  notify: (email: string, outcome: AccountDeletionOutcome) => Promise<void>;
  now?: Date;
}

async function settle(
  dataAbstraction: AppDataAbstraction,
  userId: string,
  options: Options,
  now: Date,
): Promise<AccountDeletionOutcome | null> {
  // Asked again under the lock: it may have been cancelled since the list
  const request = await AccountDeletionModel.query().findById(userId);

  if (request?.confirmed_at == null || request.delete_at == null) {
    return null;
  }

  const user = await UserModel.query()
    .findById(userId)
    .select('encrypted_email')
    .throwIfNotFound();
  const email = decryptUserEmail(user.encrypted_email);
  const { confirmed_at: confirmedAt } = request;

  const keep = async (outcome: 'used' | 'only-owner') => {
    // The mail first: if it fails, the next run tries again
    await options.notify(email, outcome);
    await AccountDeletionModel.query().deleteById(userId);

    return outcome;
  };

  const usedSince = await SessionModel.query()
    .where('user_id', userId)
    .where((builder) =>
      builder
        .where('creation_date', '>', confirmedAt)
        .orWhere('last_refresh_date', '>', confirmedAt),
    )
    .resultSize();

  if (usedSince > 0) {
    return await keep('used');
  }

  if (request.delete_at > now) {
    return null;
  }

  try {
    await deleteUser(dataAbstraction, userId, {
      deleteCustomer: options.deleteCustomer,
    });
  } catch (error) {
    if (error instanceof DeleteUserError && error.code === 'BAD_REQUEST') {
      return await keep('only-owner');
    }

    throw error;
  }

  try {
    await options.notify(email, 'deleted');
  } catch (error) {
    // The account is gone, and so is the address to try again with
    console.error('Failed to mail that an account was deleted:', error);
  }

  return 'deleted';
}

/**
 * Deletes the accounts whose wait is over, and cancels the deletion of those
 * that were used meanwhile (looked for on every run, not only when due: old
 * sessions are purged). Returns false if the job failed.
 */
export async function cleanAccountDeletions(
  dataAbstraction: AppDataAbstraction,
  withUserLock: WithUserLock,
  options: Options,
) {
  const now = options.now ?? new Date();
  let failed = 0;

  try {
    await AccountDeletionModel.query()
      .whereNull('confirmed_at')
      .where('code_expires_at', '<', now)
      .delete();

    const requests = await AccountDeletionModel.query()
      .whereNotNull('confirmed_at')
      .orderBy('delete_at')
      .select('user_id');

    for (const { user_id: userId } of requests) {
      try {
        await withUserLock(userId, async () => {
          const outcome = await settle(dataAbstraction, userId, options, now);

          if (outcome != null) {
            console.log(`Account deletion by mail: ${outcome}.`);
          }
        });
      } catch (error) {
        // One bad account must not stop the others
        failed++;

        console.error(`Failed to delete user ${userId} as asked:`, error);
      }
    }
  } catch (error) {
    console.error('Failed to run the account deletions:', error);

    return false;
  }

  return failed === 0;
}
