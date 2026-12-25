import {
  GroupJoinInvitationModel,
  GroupJoinRequestModel,
  GroupMemberModel,
  PageModel,
  SessionModel,
  UserModel,
  UserPageModel,
} from '@deeplib/db';
import { assertLocksHeld } from '@stdlib/locks';
import type { TransactionOrKnex } from 'objection';
import { raw } from 'objection';

import { decryptUserEmail } from './emails';
import type { AppDataAbstraction } from './utils';

/** Why an account cannot be deleted: the code is a tRPC error code. */
export class DeleteUserError extends Error {
  constructor(
    message: string,
    readonly code: 'BAD_REQUEST' | 'NOT_FOUND',
  ) {
    super(message);
  }
}

interface Membership {
  group_id: string;
  role: string;
  member_count: number;
  owner_count: number;
}

/** The groups of a user, with how many members and owners each has */
async function getMemberships(userId: string, trx?: TransactionOrKnex) {
  return await GroupMemberModel.query(trx)
    .where('group_members.user_id', userId)
    .leftJoin(
      GroupMemberModel.query(trx)
        .groupBy('group_id')
        .select('group_id')
        .count('* as member_count')
        .as('member_counts'),
      'group_members.group_id',
      'member_counts.group_id',
    )
    .leftJoin(
      GroupMemberModel.query(trx)
        .where('role', 'owner')
        .groupBy('group_id')
        .select('group_id')
        .count('* as owner_count')
        .as('owner_counts'),
      'group_members.group_id',
      'owner_counts.group_id',
    )
    .select(
      'group_members.group_id',
      'group_members.role',
      raw('COALESCE(member_counts.member_count, 0)::int as member_count'),
      raw('COALESCE(owner_counts.owner_count, 0)::int as owner_count'),
    )
    .castTo<Membership[]>();
}

/** Only the only owner of a group with others in it leaves it ownerless */
const isOnlyOwnerOfOthers = (membership: Membership) =>
  membership.role === 'owner' &&
  membership.owner_count <= 1 &&
  membership.member_count > 1;

/** Whether deleting this user is refused, as it would leave a group ownerless */
export async function wouldLeaveGroupOwnerless(
  userId: string,
  trx?: TransactionOrKnex,
) {
  return (await getMemberships(userId, trx)).some(isOnlyOwnerOfOthers);
}

/**
 * Deletes a user, the groups where they are the only member, and every cached
 * value that refers to them. The database removes the rest by cascade.
 *
 * Runs in one database transaction. If `deleteCustomer` throws, nothing is
 * deleted.
 */
export async function deleteUser(
  dataAbstraction: AppDataAbstraction,
  userId: string,
  options?: {
    deleteCustomer?: (customerId: string) => Promise<unknown>;
  },
) {
  await dataAbstraction.transaction(async (dtrx) => {
    // The feedback they sent may hold personal text and a reply email, and
    // account deletion promises that all their data goes

    if (dtrx.trx == null) {
      throw new Error('Deleting a user needs a database transaction.');
    }

    await dtrx.trx.raw('DELETE FROM public.feedback WHERE user_id = ?', [
      userId,
    ]);

    const memberships = await getMemberships(userId, dtrx.trx);

    if (memberships.some(isOnlyOwnerOfOthers)) {
      throw new DeleteUserError(
        'Some groups would be left without an owner. Transfer ownership before deleting your account.',
        'BAD_REQUEST',
      );
    }

    const idsOfGroupsToDelete = memberships
      .filter((membership) => membership.member_count <= 1)
      .map((membership) => membership.group_id);

    // Get all user data

    const [
      groupPageIds,
      invitations,
      requests,
      visitedPageIds,
      sessions,
      user,
    ] = await Promise.all([
      PageModel.query(dtrx.trx)
        .whereIn('group_id', idsOfGroupsToDelete)
        .select('pages.id'),

      GroupJoinInvitationModel.query(dtrx.trx)
        .where('user_id', userId)
        .select('group_id'),
      GroupJoinRequestModel.query(dtrx.trx)
        .where('user_id', userId)
        .select('group_id'),

      UserPageModel.query(dtrx.trx).where('user_id', userId).select('page_id'),

      SessionModel.query(dtrx.trx)
        .where('user_id', userId)
        .whereNot('invalidated', true)
        .select('id'),

      UserModel.query(dtrx.trx)
        .findById(userId)
        .select('encrypted_email', 'personal_group_id', 'customer_id'),
    ]);

    if (user == null) {
      throw new DeleteUserError('User not found', 'NOT_FOUND');
    }

    // Delete all user data

    await Promise.all([
      ...groupPageIds.map((page) =>
        dataAbstraction.delete('page', page.id, {
          dtrx,
          notifyOnly: true,
        }),
      ),

      ...invitations.map((invitation) =>
        dataAbstraction.delete(
          'group-join-invitation',
          `${invitation.group_id}:${userId}`,
          { dtrx, notifyOnly: true },
        ),
      ),
      ...requests.map((request) =>
        dataAbstraction.delete(
          'group-join-request',
          `${request.group_id}:${userId}`,
          { dtrx, notifyOnly: true },
        ),
      ),
      ...memberships.map((member) =>
        dataAbstraction.delete('group-member', `${member.group_id}:${userId}`, {
          dtrx,
          notifyOnly: true,
        }),
      ),

      ...idsOfGroupsToDelete.map((groupId) =>
        dataAbstraction.delete('group', groupId, {
          dtrx,
        }),
      ),

      ...visitedPageIds.map((page) =>
        dataAbstraction.delete('user-page', `${userId}:${page.page_id}`, {
          dtrx,
          notifyOnly: true,
        }),
      ),

      ...sessions.map((session) =>
        dataAbstraction.patch(
          'session',
          session.id,
          { invalidated: true },
          { dtrx, notifyOnly: true },
        ),
      ),

      ...(user.customer_id != null
        ? [
            dataAbstraction.delete('customer', user.customer_id, {
              dtrx,
              notifyOnly: true,
            }),
          ]
        : []),

      dataAbstraction.delete('email', decryptUserEmail(user.encrypted_email), {
        dtrx,
        notifyOnly: true,
      }),

      dataAbstraction.delete('user', userId, { dtrx }),
    ]);

    // What follows can't be rolled back: be sure the locks are still ours
    await assertLocksHeld(dtrx.trx);

    // Delete the payment customer

    if (user.customer_id != null && options?.deleteCustomer != null) {
      await options.deleteCustomer(user.customer_id);
    }
  });
}
