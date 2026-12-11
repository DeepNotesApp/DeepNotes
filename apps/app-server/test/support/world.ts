// What the integration tests of the procedures start from
import { randomBytes } from 'crypto';
import { vi } from 'vitest';

export const newId = () => randomBytes(16).toString('base64url').slice(0, 21);

export function stubSecrets() {
  for (const [index, name] of [
    'ACCESS_SECRET',
    'REFRESH_SECRET',
    'USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY',
    'GROUP_REHASHED_PASSWORD_HASH_ENCRYPTION_KEY',
    'USER_AUTHENTICATOR_SECRET_ENCRYPTION_KEY',
    'USER_RECOVERY_CODES_ENCRYPTION_KEY',
    'USER_EMAIL_ENCRYPTION_KEY',
    'USER_EMAIL_SECRET',
  ].entries()) {
    vi.stubEnv(name, Buffer.alloc(32, index + 1).toString('base64'));
  }
}

export interface User {
  id: string;
  groupId: string;
  pageId: string;
  snapshotId: string;
}

export async function createPage(knex: any, groupId: string, id = newId()) {
  await knex('pages').insert({
    id,
    group_id: groupId,
    encrypted_symmetric_keyring: Buffer.from([1]),
    encrypted_relative_title: Buffer.from([1]),
    encrypted_absolute_title: Buffer.from([1]),
  });

  return id;
}

export async function createSnapshot(knex: any, pageId: string) {
  const [{ id }] = await knex('page_snapshots')
    .insert({
      page_id: pageId,
      encrypted_symmetric_key: Buffer.from([1]),
      encrypted_data: Buffer.from([1]),
      type: 'manual',
    })
    .returning('id');

  return id as string;
}

/** A group that takes no join requests, with these members */
export async function createGroup(
  knex: any,
  members: [userId: string, role: string][],
  { id = newId(), mainPageId = newId() } = {},
) {
  await knex('groups').insert({
    id,
    main_page_id: mainPageId,
    encrypted_name: Buffer.alloc(1),
    public_keyring: Buffer.alloc(1),
    encrypted_private_keyring: Buffer.alloc(1),
    encrypted_content_keyring: Buffer.alloc(1),
    // Anyone may ask to join unless the group says otherwise
    are_join_requests_allowed: false,
  });

  for (const [userId, role] of members) {
    await knex('group_members').insert({
      user_id: userId,
      group_id: id,
      role,
      encrypted_internal_keyring: Buffer.alloc(1),
    });
  }

  return id;
}

/** A user with a personal group, its main page and a snapshot of that */
export async function createUser(knex: any, plan = 'pro'): Promise<User> {
  const [id, groupId, pageId] = [newId(), newId(), newId()];

  await knex('users').insert({
    id,
    // Pro by default, so that what refuses is not the subscription
    plan,
    starting_page_id: pageId,
    personal_group_id: groupId,
    public_keyring: Buffer.alloc(1),
    encrypted_private_keyring: Buffer.alloc(1),
    encrypted_symmetric_keyring: Buffer.alloc(1),
    encrypted_default_arrow: Buffer.alloc(1),
    encrypted_default_note: Buffer.alloc(1),
    encrypted_email: randomBytes(8),
    email_hash: randomBytes(8),
    encrypted_rehashed_login_hash: Buffer.alloc(1),
    recent_page_ids: [],
    recent_group_ids: [],
  });
  await createGroup(knex, [[id, 'owner']], {
    id: groupId,
    mainPageId: pageId,
  });
  // Only a personal group has an owner
  await knex('groups').where('id', groupId).update({ user_id: id });
  await createPage(knex, groupId, pageId);

  return {
    id,
    groupId,
    pageId,
    snapshotId: await createSnapshot(knex, pageId),
  };
}
