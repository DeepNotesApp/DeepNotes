import {
  DeviceModel,
  GroupJoinInvitationModel,
  GroupJoinRequestModel,
  GroupMemberModel,
  GroupModel,
  PageModel,
  SessionModel,
  UserModel,
} from '@deeplib/db';
import type { DataTransaction } from '@stdlib/data';
import type { SqlRunner } from '@stdlib/db';

import { deleteUser } from './delete-user';
import type { AppDataAbstraction } from './utils';

/**
 * Housekeeping jobs of the scheduler Worker. They take what they work with as
 * arguments and never read the environment.
 */

/**
 * Runs `action` while holding the lock that the requests changing this user's
 * pages hold.
 */
export type WithUserLock = (
  userId: string,
  action: () => Promise<void>,
) => Promise<void>;

/** How many objects one transaction removes: it holds its locks until it ends */
export const CLEAN_BATCH_SIZE = 200;

/** A run stops after this many batches; the next run continues */
const MAX_BATCHES_PER_RUN = 50;

async function deletePages(
  dataAbstraction: AppDataAbstraction,
  pageIds: string[],
  dtrx: DataTransaction,
) {
  await Promise.all(
    pageIds.flatMap((pageId) => [
      // Their rows go with the page (ON DELETE CASCADE); only telling
      // listeners is left. These hashes are keyed by page id, not by their own row id, so
      // a database delete by that key cannot work.
      dataAbstraction.delete('page-backlinks', pageId, {
        dtrx,
        notifyOnly: true,
      }),
      dataAbstraction.delete('page-snapshots', pageId, {
        dtrx,
        notifyOnly: true,
      }),
      dataAbstraction.delete('page', pageId, { dtrx }),
    ]),
  );
}

/**
 * Removes pages and groups whose permanent deletion date has passed, a batch at
 * a time (a backlog after a long pause must not become one huge transaction).
 * Returns false if the job failed.
 */
export async function cleanDeletedObjects(
  dataAbstraction: AppDataAbstraction,
  withUserLock: WithUserLock,
  options?: { now?: Date; batchSize?: number },
) {
  // One instant for the whole run, so that every query agrees on what is due
  const now = options?.now ?? new Date();
  const batchSize = options?.batchSize ?? CLEAN_BATCH_SIZE;

  let cleanedPages = 0;
  let cleanedGroups = 0;

  try {
    let batches = 0;

    // Pages that are due, or that sit in a group that is due
    while (batches < MAX_BATCHES_PER_RUN) {
      const pages = (await PageModel.query()
        .join('groups', 'groups.id', 'pages.group_id')
        .where((builder) =>
          builder
            .where('pages.permanent_deletion_date', '<', now)
            .orWhere('groups.permanent_deletion_date', '<', now),
        )
        .orderBy('pages.id')
        .limit(batchSize)
        .select(
          'pages.id',
          'pages.free',
          'pages.permanent_deletion_date',
          'groups.user_id',
        )) as unknown as {
        id: string;
        permanent_deletion_date: Date | null;
        free: boolean | null;
        user_id: string | null;
      }[];

      if (pages.length === 0) {
        break;
      }

      // A free page that expired in the trash still holds its owner's slot
      // (permanent deletion already gave back the ones it deleted). Only a
      // personal group has an owner.
      const holdingSlots = new Map<string, string[]>();
      const others: string[] = [];

      for (const page of pages) {
        // Not for pages that go with their group: that is an account being
        // deleted, and its user may be gone already
        const due =
          page.permanent_deletion_date != null &&
          page.permanent_deletion_date < now;

        if (due && page.free && page.user_id != null) {
          const held = holdingSlots.get(page.user_id) ?? [];

          holdingSlots.set(page.user_id, [...held, page.id]);
        } else {
          others.push(page.id);
        }
      }

      // The count of used slots is read and written back, here as by the
      // requests that create and delete pages: one at a time for each user
      for (const [userId, pageIds] of holdingSlots) {
        await withUserLock(userId, async () => {
          // Asked again: a request may have given a slot back since the list
          const released = await PageModel.query()
            .whereIn('id', pageIds)
            .where('free', true)
            .resultSize();
          const used = await dataAbstraction.hget(
            'user',
            userId,
            'num-free-pages',
          );

          await dataAbstraction.transaction(async (dtrx) => {
            await dataAbstraction.patch(
              'user',
              userId,
              { num_free_pages: Math.max(0, used - released) },
              { dtrx },
            );
            await deletePages(dataAbstraction, pageIds, dtrx);
          });
        });
      }

      await dataAbstraction.transaction(async (dtrx) => {
        await deletePages(dataAbstraction, others, dtrx);
      });

      cleanedPages += pages.length;
      batches++;
    }

    while (batches < MAX_BATCHES_PER_RUN) {
      const groups = await GroupModel.query()
        .where('permanent_deletion_date', '<', now)
        .orderBy('id')
        .limit(batchSize)
        .select('id');

      if (groups.length === 0) {
        break;
      }

      const groupIds = groups.map((group) => group.id);

      const [invitations, requests, members] = await Promise.all([
        GroupJoinInvitationModel.query().whereIn('group_id', groupIds),
        GroupJoinRequestModel.query().whereIn('group_id', groupIds),
        GroupMemberModel.query().whereIn('group_id', groupIds),
      ]);

      await dataAbstraction.transaction(async (dtrx) => {
        await Promise.all([
          ...invitations.map((invitation) =>
            dataAbstraction.delete(
              'group-join-invitation',
              `${invitation.group_id}:${invitation.user_id}`,
              { dtrx, notifyOnly: true },
            ),
          ),
          ...requests.map((request) =>
            dataAbstraction.delete(
              'group-join-request',
              `${request.group_id}:${request.user_id}`,
              { dtrx, notifyOnly: true },
            ),
          ),
          ...members.map((member) =>
            dataAbstraction.delete(
              'group-member',
              `${member.group_id}:${member.user_id}`,
              { dtrx, notifyOnly: true },
            ),
          ),

          ...groups.map((group) =>
            dataAbstraction.delete('group', group.id, { dtrx }),
          ),
        ]);
      });

      cleanedGroups += groups.length;
      batches++;
    }

    if (batches >= MAX_BATCHES_PER_RUN) {
      console.log('More deleted objects are waiting; the next run continues.');
    }

    if (cleanedPages > 0) {
      console.log(
        `Successfully cleaned ${cleanedPages} permanently deleted pages.`,
      );
    }

    if (cleanedGroups > 0) {
      console.log(
        `Successfully cleaned ${cleanedGroups} permanently deleted groups.`,
      );
    }
  } catch (error) {
    console.error('Failed to clean deleted objects:', error);

    return false;
  }

  return true;
}

/** A demo account untouched for this long is considered abandoned */
export const DEMO_MAX_IDLE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Deletes demo accounts that nobody has used for a week. Anyone can create
 * them without signing in, so without this they would pile up forever.
 *
 * A demo account counts as in use while any of its sessions was refreshed
 * recently, so one that someone is still working in is never touched.
 */
export async function purgeDemoUsers(
  dataAbstraction: AppDataAbstraction,
  options?: { now?: Date; limit?: number },
) {
  const cutoff = new Date(
    (options?.now ?? new Date()).getTime() - DEMO_MAX_IDLE_MS,
  );

  const users = await UserModel.query()
    .where('demo', true)
    .where('creation_date', '<', cutoff)
    .whereNotExists(
      SessionModel.query()
        .whereColumn('sessions.user_id', 'users.id')
        .where('sessions.last_refresh_date', '>=', cutoff),
    )
    .orderBy('creation_date')
    .limit(options?.limit ?? 200)
    .select('id');

  return await deleteUsers(dataAbstraction, users, 'demo');
}

async function deleteUsers(
  dataAbstraction: AppDataAbstraction,
  users: { id: string }[],
  kind: 'demo' | 'unverified',
) {
  let deleted = 0;
  let failed = 0;

  for (const user of users) {
    try {
      await deleteUser(dataAbstraction, user.id);

      deleted++;
    } catch (error) {
      // One bad account must not stop the others
      failed++;

      console.error(`Failed to purge ${kind} user ${user.id}:`, error);
    }
  }

  return { found: users.length, deleted, failed };
}

/** Returns false if the job failed */
export async function cleanDemoUsers(dataAbstraction: AppDataAbstraction) {
  try {
    const result = await purgeDemoUsers(dataAbstraction);

    if (result.found > 0) {
      console.log(
        `Purged ${result.deleted} of ${result.found} abandoned demo accounts (${result.failed} failed).`,
      );
    }

    return result.failed === 0;
  } catch (error) {
    console.error('Failed to purge demo accounts:', error);

    return false;
  }
}

/** How long after its link expired a sign-up is still kept */
export const UNVERIFIED_KEPT_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Deletes sign-ups that were never completed: the address was not verified,
 * so nobody could sign in to them, and they hold an email address.
 */
export async function purgeUnverifiedUsers(
  dataAbstraction: AppDataAbstraction,
  options?: { now?: Date; limit?: number },
) {
  const cutoff = new Date(
    (options?.now ?? new Date()).getTime() - UNVERIFIED_KEPT_MS,
  );

  const users = await UserModel.query()
    .where('demo', false)
    .where('email_verified', false)
    .where('email_verification_expiration_date', '<', cutoff)
    // Belt and braces: an account that was ever signed in to is left alone
    .whereNotExists(
      DeviceModel.query().whereColumn('devices.user_id', 'users.id'),
    )
    .orderBy('email_verification_expiration_date')
    .limit(options?.limit ?? 200)
    .select('id');

  return await deleteUsers(dataAbstraction, users, 'unverified');
}

/** Returns false if the job failed */
export async function cleanUnverifiedUsers(
  dataAbstraction: AppDataAbstraction,
) {
  try {
    const result = await purgeUnverifiedUsers(dataAbstraction);

    if (result.found > 0) {
      console.log(
        `Purged ${result.deleted} of ${result.found} unverified sign-ups (${result.failed} failed).`,
      );
    }

    return result.failed === 0;
  } catch (error) {
    console.error('Failed to purge unverified sign-ups:', error);

    return false;
  }
}

/**
 * Removes what has expired in the short-lived tables. Nothing reads it any
 * more; this only keeps the tables small. Returns false if the job failed.
 */
export async function purgeExpiredRows(run: SqlRunner) {
  try {
    await run('DELETE FROM locks WHERE expires_at <= now()', []);
    // A week past their end, when no token of theirs is valid any more
    await run(
      `DELETE FROM sessions WHERE expiration_date < now() - interval '7 days'`,
      [],
    );
    await run('DELETE FROM rate_limits WHERE expires_at <= now()', []);
    // A long message is only needed while its notification is delivered
    await run(
      `DELETE FROM pubsub_messages WHERE created_at < now() - interval '1 minute'`,
      [],
    );

    return true;
  } catch (error) {
    console.error('Failed to purge expired rows:', error);

    return false;
  }
}
