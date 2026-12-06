import {
  GroupJoinInvitationModel,
  GroupJoinRequestModel,
  GroupMemberModel,
  GroupModel,
  PageModel,
  SessionModel,
  UserModel,
} from '@deeplib/db';

import { deleteUser } from './delete-user';
import type { AppDataAbstraction } from './utils';

/**
 * Housekeeping jobs. They run from the Node scheduler (`--once` or on timers)
 * and from the Cloudflare cron Worker, so they take the data layer as an
 * argument and never read the environment.
 */

/** How many objects one transaction removes: it holds its locks until it ends */
export const CLEAN_BATCH_SIZE = 200;

/** A run stops after this many batches; the next run continues */
const MAX_BATCHES_PER_RUN = 50;

/**
 * Removes pages and groups whose permanent deletion date has passed, a batch at
 * a time (a backlog after a long pause must not become one huge transaction).
 * Returns false if the job failed.
 */
export async function cleanDeletedObjects(
  dataAbstraction: AppDataAbstraction,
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
      const releases = new Map<string, number>();

      for (const page of pages) {
        // Not for pages that go with their group: that is an account being
        // deleted, and its user may be gone already
        const due =
          page.permanent_deletion_date != null &&
          page.permanent_deletion_date < now;

        if (due && page.free && page.user_id != null) {
          releases.set(page.user_id, (releases.get(page.user_id) ?? 0) + 1);
        }
      }

      await dataAbstraction.transaction(async (dtrx) => {
        for (const [userId, count] of releases) {
          const used = await dataAbstraction.hget(
            'user',
            userId,
            'num-free-pages',
          );

          await dataAbstraction.patch(
            'user',
            userId,
            { num_free_pages: Math.max(0, used - count) },
            { dtrx },
          );
        }

        await Promise.all(
          pages.flatMap((page) => [
            // Their rows go with the page (ON DELETE CASCADE); only the cache
            // is left. These hashes are keyed by page id, not by their own
            // row id, so a database delete by that key cannot work.
            dataAbstraction.delete('page-backlinks', page.id, {
              dtrx,
              cacheOnly: true,
            }),
            dataAbstraction.delete('page-snapshots', page.id, {
              dtrx,
              cacheOnly: true,
            }),
            dataAbstraction.delete('page', page.id, { dtrx }),
          ]),
        );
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
              { dtrx, cacheOnly: true },
            ),
          ),
          ...requests.map((request) =>
            dataAbstraction.delete(
              'group-join-request',
              `${request.group_id}:${request.user_id}`,
              { dtrx, cacheOnly: true },
            ),
          ),
          ...members.map((member) =>
            dataAbstraction.delete(
              'group-member',
              `${member.group_id}:${member.user_id}`,
              { dtrx, cacheOnly: true },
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

  let deleted = 0;
  let failed = 0;

  for (const user of users) {
    try {
      await deleteUser(dataAbstraction, user.id);

      deleted++;
    } catch (error) {
      // One bad account must not stop the others
      failed++;

      console.error(`Failed to purge demo user ${user.id}:`, error);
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
