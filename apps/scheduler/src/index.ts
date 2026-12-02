import './env';

import {
  GroupJoinInvitationModel,
  GroupJoinRequestModel,
  GroupMemberModel,
  GroupModel,
  PageModel,
} from '@deeplib/db';

import { dataAbstraction } from './data/data-abstraction';
import { initKnex } from './data/knex';
import { purgeDemoUsers } from './purge-demo-users';

initKnex();

// `--once` runs every job one time and exits, so any cron (a Cloudflare cron
// trigger, a Kubernetes CronJob, GitHub Actions) can run it without a
// long-lived process. Without it, the jobs repeat on their own timers.
const once = process.argv.includes('--once');

/** Returns false if the job failed */
async function cleanDeletedObjects() {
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

    await dataAbstraction().transaction(async (dtrx) => {
      await Promise.all([
        ...permanentlyDeletedPages.flatMap((page) => [
          dataAbstraction().delete('page-backlinks', page.id, { dtrx }),
          dataAbstraction().delete('page-snapshots', page.id, { dtrx }),
          dataAbstraction().delete('page', page.id, { dtrx }),
        ]),

        ...groupJoinInvitations.map((invitation) =>
          dataAbstraction().delete(
            'group-join-invitation',
            `${invitation.group_id}:${invitation.user_id}`,
            { dtrx, cacheOnly: true },
          ),
        ),
        ...groupJoinRequests.map((request) =>
          dataAbstraction().delete(
            'group-join-request',
            `${request.group_id}:${request.user_id}`,
            { dtrx, cacheOnly: true },
          ),
        ),
        ...groupMembers.map((member) =>
          dataAbstraction().delete(
            'group-member',
            `${member.group_id}:${member.user_id}`,
            { dtrx, cacheOnly: true },
          ),
        ),

        ...permanentlyDeletedGroups.map((group) =>
          dataAbstraction().delete('group', group.id, { dtrx }),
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

async function cleanDemoUsers() {
  try {
    const result = await purgeDemoUsers();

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

async function loop(job: () => Promise<boolean>, intervalMs: number) {
  await job();

  setTimeout(() => void loop(job, intervalMs), intervalMs);
}

if (once) {
  void (async () => {
    const results = [await cleanDeletedObjects(), await cleanDemoUsers()];

    // Close connections so the process can end
    process.exit(results.every(Boolean) ? 0 : 1);
  })();
} else {
  void loop(cleanDeletedObjects, 24 * 60 * 60 * 1000);

  // Hourly, 200 at a time: a large backlog clears in days, without a long lock
  void loop(cleanDemoUsers, 60 * 60 * 1000);
}
