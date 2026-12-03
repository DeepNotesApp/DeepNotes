import {
  GroupJoinInvitationModel,
  GroupJoinRequestModel,
  GroupMemberModel,
  GroupModel,
  PageModel,
  SessionModel,
  UserModel,
} from '@deeplib/db';
import type { DataAbstraction } from '@stdlib/data';

import { deleteUser } from './delete-user';

/**
 * Housekeeping jobs. They run from the Node scheduler (`--once` or on timers)
 * and from the Cloudflare cron Worker, so they take the data layer as an
 * argument and never read the environment.
 */

/** Returns false if the job failed */
export async function cleanDeletedObjects(dataAbstraction: DataAbstraction) {
  try {
    const [
      permanentlyDeletedPages,

      groupJoinInvitations,
      groupJoinRequests,
      groupMembers,

      permanentlyDeletedGroups,
    ] = await Promise.all([
      PageModel.query()
        .join('groups', 'groups.id', 'pages.group_id')
        .where('pages.permanent_deletion_date', '<', new Date())
        .orWhere('groups.permanent_deletion_date', '<', new Date())
        .select('pages.id'),

      GroupJoinInvitationModel.query()
        .join('groups', 'groups.id', 'group_join_invitations.group_id')
        .where('groups.permanent_deletion_date', '<', new Date()),
      GroupJoinRequestModel.query()
        .join('groups', 'groups.id', 'group_join_requests.group_id')
        .where('groups.permanent_deletion_date', '<', new Date()),
      GroupMemberModel.query()
        .join('groups', 'groups.id', 'group_members.group_id')
        .where('groups.permanent_deletion_date', '<', new Date()),

      GroupModel.query()
        .where('permanent_deletion_date', '<', new Date())
        .select('id'),
    ]);

    await dataAbstraction.transaction(async (dtrx) => {
      await Promise.all([
        ...permanentlyDeletedPages.flatMap((page) => [
          dataAbstraction.delete('page-backlinks', page.id, { dtrx }),
          dataAbstraction.delete('page-snapshots', page.id, { dtrx }),
          dataAbstraction.delete('page', page.id, { dtrx }),
        ]),

        ...groupJoinInvitations.map((invitation) =>
          dataAbstraction.delete(
            'group-join-invitation',
            `${invitation.group_id}:${invitation.user_id}`,
            { dtrx, cacheOnly: true },
          ),
        ),
        ...groupJoinRequests.map((request) =>
          dataAbstraction.delete(
            'group-join-request',
            `${request.group_id}:${request.user_id}`,
            { dtrx, cacheOnly: true },
          ),
        ),
        ...groupMembers.map((member) =>
          dataAbstraction.delete(
            'group-member',
            `${member.group_id}:${member.user_id}`,
            { dtrx, cacheOnly: true },
          ),
        ),

        ...permanentlyDeletedGroups.map((group) =>
          dataAbstraction.delete('group', group.id, { dtrx }),
        ),
      ]);
    });

    console.log('Successfully cleaned.');

    if (permanentlyDeletedPages.length > 0) {
      console.log(
        `Successfully cleaned ${permanentlyDeletedPages.length} permanently deleted pages.`,
      );
    }

    if (permanentlyDeletedGroups.length > 0) {
      console.log(
        `Successfully cleaned ${permanentlyDeletedGroups.length} permanently deleted groups.`,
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
  dataAbstraction: DataAbstraction,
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
export async function cleanDemoUsers(dataAbstraction: DataAbstraction) {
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
