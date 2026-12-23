// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// What someone on the free plan may do with other people's groups: join, ask
// to join, change their mind and leave. Managing members stays Pro.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createGroup, createUser, newId, stubSecrets } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

if (enabled) {
  stubSecrets();
}

const bytes = () => new Uint8Array([1]);

describe.skipIf(!enabled)('someone on the free plan', () => {
  let knex: any;
  let context: (userId: string) => any;
  let steps: Record<
    'acceptInvitation' | 'invite' | 'request' | 'cancelRequest' | 'remove',
    (opts: any) => Promise<any>
  >;

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );
    const { PostgresRateLimitStore, modelSqlRunner } = await import(
      '@deeplib/data'
    );
    const { assertUserSubscribed } = await import('../src/utils/users');

    knex = support.getKnex();
    context = (userId) => {
      // A new one each time: nothing is remembered from what the test wrote
      const dataAbstraction = support.dataAbstraction();

      return {
        userId,
        dataAbstraction,
        rateLimits: new PostgresRateLimitStore(modelSqlRunner),
        assertUserSubscribed: (check: { userId: string }) =>
          assertUserSubscribed({ ...check, dataAbstraction }),
      };
    };
    steps = {
      acceptInvitation: (
        await import('../src/websocket/groups/join-invitations/accept')
      ).acceptStep1 as any,
      invite: (await import('../src/websocket/groups/join-invitations/send'))
        .sendStep1 as any,
      request: (await import('../src/websocket/groups/join-requests/send'))
        .sendStep1 as any,
      cancelRequest: (
        await import('../src/websocket/groups/join-requests/cancel')
      ).cancelStep1 as any,
      remove: (await import('../src/websocket/groups/remove-user'))
        .removeUserStep1 as any,
    };
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  async function world(...members: string[]) {
    const [owner, free] = [
      await createUser(knex),
      await createUser(knex, 'basic'),
    ];
    const groupId = await createGroup(knex, [
      [owner.id, 'owner'],
      ...members.map((role) => [free.id, role] as [string, string]),
    ]);

    await knex('groups')
      .where('id', groupId)
      .update({ are_join_requests_allowed: true });

    return { owner, free, groupId };
  }

  const call = (step: keyof typeof steps, userId: string, input: unknown) =>
    steps[step]({ ctx: context(userId), state: {}, input });
  const roleOf = async (groupId: string, userId: string) =>
    (
      await knex('group_members')
        .where({ group_id: groupId, user_id: userId })
        .first('role')
    )?.role;

  const invitation = (groupId: string, patientId: string) => ({
    groupId,
    patientId,
    invitationRole: 'member',
    encryptedAccessKeyring: bytes(),
    encryptedInternalKeyring: bytes(),
    userEncryptedName: bytes(),
    userEncryptedNameForUser: bytes(),
  });
  const request = (groupId: string) => ({
    groupId,
    encryptedUserName: bytes(),
    encryptedUserNameForUser: bytes(),
  });

  it('accepts an invitation, and gets the role it was for', async () => {
    const { owner, free, groupId } = await world();

    await call('invite', owner.id, invitation(groupId, free.id));
    await call('acceptInvitation', free.id, {
      groupId,
      userEncryptedName: bytes(),
    });

    expect(await roleOf(groupId, free.id)).toBe('member');
  });

  it('cannot accept what nobody offered', async () => {
    const { free, groupId } = await world();

    await expect(
      call('acceptInvitation', free.id, {
        groupId,
        userEncryptedName: bytes(),
      }),
    ).rejects.toThrow(/No pending invitation/);
  });

  it('asks to join and cancels it, a few times a day', async () => {
    const { free, groupId } = await world();

    for (let i = 0; i < 3; i++) {
      await call('request', free.id, request(groupId));
      await call('cancelRequest', free.id, { groupId });
    }

    await expect(call('request', free.id, request(groupId))).rejects.toThrow(
      /a lot of join requests/,
    );
  });

  it('leaves', async () => {
    const { free, groupId } = await world('member');

    await call('remove', free.id, { groupId, patientId: free.id });

    expect(await roleOf(groupId, free.id)).toBeUndefined();
  });

  it('manages nobody, whatever their role', async () => {
    const { free, groupId } = await world('admin');
    const member = await createUser(knex);

    await knex('group_members').insert({
      user_id: member.id,
      group_id: groupId,
      role: 'member',
      encrypted_internal_keyring: Buffer.alloc(1),
    });

    await expect(
      call('remove', free.id, { groupId, patientId: member.id }),
    ).rejects.toThrow(/requires a Pro plan/);
    await expect(
      call('invite', free.id, invitation(groupId, newId())),
    ).rejects.toThrow(/requires a Pro plan/);
    expect(await roleOf(groupId, member.id)).toBe('member');
  });
});
