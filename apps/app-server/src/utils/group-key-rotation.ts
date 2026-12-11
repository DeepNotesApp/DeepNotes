import type { AppDataAbstraction } from '@deeplib/data';
import type { UserModel } from '@deeplib/db';
import { GroupJoinInvitationModel, GroupJoinRequestModel } from '@deeplib/db';
import { GroupMemberModel, PageModel } from '@deeplib/db';
import type { DataTransaction } from '@stdlib/data';
import { objFromEntries } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { has } from 'lodash';
import { recordOf } from 'src/utils/zod-collections';
import { z } from 'zod';

export const groupKeyRotationSchema = z.object({
  groupAccessKeyring: z.instanceof(Uint8Array).optional(),
  groupEncryptedName: z.instanceof(Uint8Array),
  groupEncryptedContentKeyring: z.instanceof(Uint8Array),

  groupPublicKeyring: z.instanceof(Uint8Array),
  groupEncryptedPrivateKeyring: z.instanceof(Uint8Array),

  groupMembers: recordOf(
    z.object({
      encryptedAccessKeyring: z.instanceof(Uint8Array).optional(),
      encryptedInternalKeyring: z.instanceof(Uint8Array),

      encryptedName: z.instanceof(Uint8Array).nullable(),
    }),
  ),
  groupJoinInvitations: recordOf(
    z.object({
      encryptedAccessKeyring: z.instanceof(Uint8Array).optional(),
      encryptedInternalKeyring: z.instanceof(Uint8Array),

      encryptedName: z.instanceof(Uint8Array),
    }),
  ),
  groupJoinRequests: recordOf(
    z.object({
      encryptedName: z.instanceof(Uint8Array),
    }),
  ),

  groupPages: recordOf(
    z.object({
      encryptedSymmetricKeyring: z.instanceof(Uint8Array),
    }),
  ),
});

export type GroupKeyRotationValues = z.infer<typeof groupKeyRotationSchema>;

export async function getGroupKeyRotationValues(
  dataAbstraction: AppDataAbstraction,
  groupId: string,
  userId: string,
) {
  const [
    [
      groupAccessKeyring,
      groupEncryptedName,
      groupEncryptedContentKeyring,

      groupPublicKeyring,
      groupEncryptedPrivateKeyring,
    ],

    [groupEncryptedAccessKeyring, groupEncryptedInternalKeyring],

    groupMembers,
    groupJoinInvitations,
    groupJoinRequests,

    groupPages,
  ] = await Promise.all([
    dataAbstraction.hmget('group', groupId, [
      'access-keyring',
      'encrypted-name',
      'encrypted-content-keyring',

      'public-keyring',
      'encrypted-private-keyring',
    ]),

    dataAbstraction.hmget('group-member', `${groupId}:${userId}`, [
      'encrypted-access-keyring',
      'encrypted-internal-keyring',
    ]),

    GroupMemberModel.query()
      .where('group_id', groupId)
      .join('users', 'users.id', 'group_members.user_id')
      .select(
        'users.public_keyring',

        'group_members.user_id',
        'group_members.encrypted_name',
      ) as unknown as (GroupMemberModel & UserModel)[],
    GroupJoinInvitationModel.query()
      .where('group_id', groupId)
      .join('users', 'users.id', 'group_join_invitations.user_id')
      .select(
        'users.public_keyring',

        'group_join_invitations.user_id',
        'group_join_invitations.encrypted_name',
      ) as unknown as (GroupJoinInvitationModel & UserModel)[],
    GroupJoinRequestModel.query()
      .where('group_id', groupId)
      .select(
        'group_join_requests.user_id',
        'group_join_requests.encrypted_name',
      ) as unknown as (GroupJoinRequestModel & UserModel)[],

    PageModel.query()
      .where('group_id', groupId)
      .select('id', 'encrypted_symmetric_keyring')
      .orderBy('id'),
  ]);

  return {
    groupAccessKeyring: groupAccessKeyring,
    groupEncryptedName: groupEncryptedName,
    groupEncryptedContentKeyring: groupEncryptedContentKeyring,

    groupPublicKeyring: groupPublicKeyring,
    groupEncryptedPrivateKeyring: groupEncryptedPrivateKeyring,

    groupEncryptedAccessKeyring: groupEncryptedAccessKeyring,
    groupEncryptedInternalKeyring: groupEncryptedInternalKeyring,

    groupMembers: objFromEntries(
      groupMembers.map((groupMember) => [
        groupMember.user_id,
        {
          publicKeyring: groupMember.public_keyring,

          encryptedName: groupMember.encrypted_name,
        },
      ]),
    ),
    groupJoinInvitations: objFromEntries(
      groupJoinInvitations.map((groupJoinInvitation) => [
        groupJoinInvitation.user_id,
        {
          publicKeyring: groupJoinInvitation.public_keyring,

          encryptedName: groupJoinInvitation.encrypted_name,
        },
      ]),
    ),
    groupJoinRequests: objFromEntries(
      groupJoinRequests.map((groupJoinRequest) => [
        groupJoinRequest.user_id,
        {
          encryptedName: groupJoinRequest.encrypted_name,
        },
      ]),
    ),

    groupPages: objFromEntries(
      groupPages.map((page) => [
        page.id,
        {
          encryptedSymmetricKeyring: page.encrypted_symmetric_keyring,
        },
      ]),
    ),
  };
}

/**
 * What is written is chosen by the keys of these records, which the browser
 * sends: they must be the rows of the group that was checked and locked. One
 * that is missing would be left under the old keys, and one too many would be
 * a row of another group.
 */
async function assertRotatesTheWholeGroup(
  input: { groupId: string; dtrx?: DataTransaction } & GroupKeyRotationValues,
) {
  const trx = input.dtrx?.trx;

  const [members, invitations, requests, pages] = await Promise.all([
    GroupMemberModel.query(trx)
      .where('group_id', input.groupId)
      .select('user_id'),
    GroupJoinInvitationModel.query(trx)
      .where('group_id', input.groupId)
      .select('user_id'),
    GroupJoinRequestModel.query(trx)
      .where('group_id', input.groupId)
      .select('user_id'),
    PageModel.query(trx).where('group_id', input.groupId).select('id'),
  ]);

  const sent: [Record<string, unknown>, string[]][] = [
    [input.groupMembers, members.map((row) => row.user_id)],
    [input.groupJoinInvitations, invitations.map((row) => row.user_id)],
    [input.groupJoinRequests, requests.map((row) => row.user_id)],
    [input.groupPages, pages.map((row) => row.id)],
  ];

  if (
    sent.some(
      ([record, ids]) =>
        Object.keys(record).length !== ids.length ||
        ids.some((id) => !has(record, id)),
    )
  ) {
    throw new TRPCError({
      code: 'CONFLICT',
      message: 'The group changed while its keys were rotated. Try again.',
    });
  }
}

export async function rotateGroupKeys(
  input: {
    dataAbstraction: AppDataAbstraction;

    groupId: string;

    dtrx?: DataTransaction;
  } & GroupKeyRotationValues,
) {
  await assertRotatesTheWholeGroup(input);

  await input.dataAbstraction.patch(
    'group',
    input.groupId,
    {
      access_keyring:
        input.groupAccessKeyring != null ? input.groupAccessKeyring : null,

      encrypted_name: input.groupEncryptedName,
      encrypted_content_keyring: input.groupEncryptedContentKeyring,

      public_keyring: input.groupPublicKeyring,
      encrypted_private_keyring: input.groupEncryptedPrivateKeyring,
    },
    { dtrx: input.dtrx },
  );

  for (const [userId, groupMember] of Object.entries(input.groupMembers)) {
    await input.dataAbstraction.patch(
      'group-member',
      `${input.groupId}:${userId}`,
      {
        encrypted_access_keyring:
          groupMember.encryptedAccessKeyring != null
            ? groupMember.encryptedAccessKeyring
            : null,
        encrypted_internal_keyring: groupMember.encryptedInternalKeyring,

        encrypted_name: groupMember.encryptedName,
      },
      { dtrx: input.dtrx },
    );
  }

  for (const [userId, groupJoinInvitation] of Object.entries(
    input.groupJoinInvitations,
  )) {
    await input.dataAbstraction.patch(
      'group-join-invitation',
      `${input.groupId}:${userId}`,
      {
        encrypted_access_keyring:
          groupJoinInvitation.encryptedAccessKeyring != null
            ? groupJoinInvitation.encryptedAccessKeyring
            : null,
        encrypted_internal_keyring:
          groupJoinInvitation.encryptedInternalKeyring,

        encrypted_name: groupJoinInvitation.encryptedName,
      },
      { dtrx: input.dtrx },
    );
  }

  for (const [userId, groupJoinRequest] of Object.entries(
    input.groupJoinRequests,
  )) {
    await input.dataAbstraction.patch(
      'group-join-request',
      `${input.groupId}:${userId}`,
      { encrypted_name: groupJoinRequest.encryptedName },
      { dtrx: input.dtrx },
    );
  }

  for (const [pageId, groupPage] of Object.entries(input.groupPages)) {
    await input.dataAbstraction.patch(
      'page',
      pageId,
      {
        encrypted_symmetric_keyring: groupPage.encryptedSymmetricKeyring,

        next_key_rotation_date: new Date(),
      },
      { dtrx: input.dtrx },
    );
  }
}
