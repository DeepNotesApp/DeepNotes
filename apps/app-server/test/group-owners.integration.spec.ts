// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// A group must always keep an owner, whether one is removed or demoted.
import { randomBytes } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

// Importing the procedures loads modules that read their secrets right away
if (enabled) {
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

const newId = () => randomBytes(16).toString('base64url').slice(0, 21);

describe.skipIf(!enabled)('the last owner of a group', () => {
  let knex: any;
  let dataAbstraction: any;
  let removeUser: typeof import('../src/websocket/groups/remove-user').removeUserStep1;
  let changeRole: typeof import('../src/websocket/groups/change-user-role').changeUserRoleStep1;
  let countGroupOwners: typeof import('../src/utils/groups').countGroupOwners;

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    removeUser = (await import('../src/websocket/groups/remove-user'))
      .removeUserStep1;
    changeRole = (await import('../src/websocket/groups/change-user-role'))
      .changeUserRoleStep1;
    countGroupOwners = (await import('../src/utils/groups')).countGroupOwners;
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  /** A group whose members have these roles. */
  async function createGroup(...roles: string[]) {
    const groupId = newId();

    await knex('groups').insert({
      id: groupId,
      main_page_id: newId(),
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
    });

    const userIds: string[] = [];

    for (const role of roles) {
      const userId = newId();

      await knex('users').insert({
        id: userId,
        starting_page_id: newId(),
        personal_group_id: newId(),
        public_keyring: Buffer.alloc(1),
        encrypted_private_keyring: Buffer.alloc(1),
        encrypted_symmetric_keyring: Buffer.alloc(1),
        encrypted_default_arrow: Buffer.alloc(1),
        encrypted_default_note: Buffer.alloc(1),
        encrypted_email: randomBytes(8),
        email_hash: randomBytes(8),
        encrypted_rehashed_login_hash: Buffer.alloc(1),
      });
      await knex('group_members').insert({
        user_id: userId,
        group_id: groupId,
        role,
        encrypted_internal_keyring: Buffer.alloc(1),
      });

      userIds.push(userId);
    }

    return { groupId, userIds };
  }

  const context = (userId: string) =>
    ({
      userId,
      dataAbstraction,
      assertUserSubscribed: async () => {},
    }) as any;

  it('counts owners as a number', async () => {
    const { groupId } = await createGroup('owner', 'owner', 'member');

    expect(await countGroupOwners(groupId)).toBe(2);
  });

  it('cannot leave', async () => {
    const { groupId, userIds } = await createGroup('owner', 'member');

    await expect(
      removeUser({
        ctx: context(userIds[0]),
        state: {},
        input: { groupId, patientId: userIds[0] },
      } as any),
    ).rejects.toThrow(/group owners/);

    expect(await countGroupOwners(groupId)).toBe(1);
  });

  it('cannot be demoted', async () => {
    const { groupId, userIds } = await createGroup('owner', 'member');

    await expect(
      changeRole({
        ctx: context(userIds[0]),
        state: {},
        input: { groupId, patientId: userIds[0], requestedRole: 'admin' },
      } as any),
    ).rejects.toThrow(/group owners/);

    expect(await countGroupOwners(groupId)).toBe(1);
  });

  it('may leave when there is another', async () => {
    const { groupId, userIds } = await createGroup('owner', 'owner');

    await removeUser({
      ctx: context(userIds[0]),
      state: {},
      input: { groupId, patientId: userIds[0] },
    } as any);

    expect(await countGroupOwners(groupId)).toBe(1);
  });
});
