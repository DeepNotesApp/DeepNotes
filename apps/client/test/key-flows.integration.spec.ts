// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// The operations that re-encrypt stored keys, run by the client's own code
// against the server's: afterwards, everything that could be read before must
// still be readable, or it is lost for good.
import { cipherContext } from '@deeplib/misc';
import type { KeyPair, SymmetricKeyring } from '@stdlib/crypto';
import {
  createKeyring,
  createPrivateKeyring,
  createSymmetricKeyring,
  DataLayer,
  wrapKeyPair,
  wrapSymmetricKey,
} from '@stdlib/crypto';
import { bytesToText, textToBytes } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { unpack } from 'msgpackr';
import { nanoid } from 'nanoid';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { ClientServices } from '../src/core/services';
import { SERVER_URL, startServer, type TestServer } from './support/server';

const session = vi.hoisted(() => ({ services: {} as any }));

// Read when used, as the app's are: modules keep what `clientServices` gives
vi.mock('../src/core/services', () => ({
  clientServices: () =>
    new Proxy({}, { get: (_, name) => session.services[name] }),
}));
// The app reloads on sign-in, so nothing it derived outlives a session
vi.mock('../src/core/computed/graph', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../src/core/computed/graph')>();
  const fresh = () => actual.createComputedGraph(session.services);

  return Object.fromEntries(
    Object.keys(actual).map((name) => [
      name,
      name === 'createComputedGraph'
        ? actual.createComputedGraph
        : () => fresh()[name as keyof ReturnType<typeof fresh>],
    ]),
  );
});
vi.mock('../src/core/stores', () => ({
  authStore: () => ({ userId: session.services.userId }),
  pagesStore: () => ({ dict: {} }),
}));
vi.mock('../src/shared/ui/dialog', () => ({
  confirmDialog: () => Promise.reject(new Error('No dialog was expected.')),
  promptDialog: () => Promise.reject(new Error('No dialog was expected.')),
}));
vi.mock('../src/shared/utils/misc', () => ({}));
vi.mock('../src/core/self-user-name', () => ({
  assertGroupDisplayName: () => undefined,
  rememberSelfUserName: () => undefined,
}));
// Argon2 is a script of the page: a plain hash stands for it
vi.mock('../src/features/auth/derive-user-values', () => ({
  deriveDeviceUserValues: (input: { email: string; password: string }) =>
    derive(input),
}));

function derive(input: { email: string; password: string }) {
  const hash = sodium.crypto_generichash(
    64,
    `${input.email}:${input.password}`,
  );

  return {
    masterKey: wrapSymmetricKey(hash.slice(0, 32)),
    loginHash: hash,
  };
}

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('operations that re-encrypt keys', () => {
  let server: TestServer;
  let createComputedGraph: typeof import('../src/core/computed/graph').createComputedGraph;

  beforeAll(async () => {
    await sodium.ready;

    vi.stubEnv('SEND_EMAILS', 'false');
    vi.stubEnv('APP_SERVER_URL', SERVER_URL);

    server = await startServer();

    vi.stubGlobal('WebSocket', server.WebSocket);

    ({ createComputedGraph } = await import('../src/core/computed/graph'));
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();

    await server?.stop();
  });

  /** What the client reads shared data through, without a cache between */
  function realtime() {
    const hget = (table: any, id: string, field: any) =>
      server.dataAbstraction.hget(table, id, field);

    return {
      hget,
      globalCtx: {
        hget: () => undefined,
        hgetAsync: hget,
        async mhgetCoalesceAsync(items: [any, string, any][]) {
          for (const [table, id, field] of items) {
            const value = await hget(table, id, field);

            if (value != null) {
              return value;
            }
          }
        },
      },
    } as unknown as ClientServices['realtime'];
  }

  /** Signs in as the login page does, and becomes the session of the client */
  async function signIn(email: string, password: string) {
    const { masterKey, loginHash } = derive({ email, password });

    server.signOut();

    const result = await server
      .caller()
      .sessions.login({ email, loginHash, rememberSession: false });

    const privateKeyring = createPrivateKeyring(
      result.encryptedPrivateKeyring,
    ).unwrapSymmetric(masterKey, {
      associatedData: cipherContext('UserPrivateKeyring', {
        userId: result.userId,
      }),
    });
    const symmetricKeyring: SymmetricKeyring = createSymmetricKeyring(
      result.encryptedSymmetricKeyring,
    ).unwrapSymmetric(masterKey, {
      associatedData: cipherContext('UserSymmetricKeyring', {
        userId: result.userId,
      }),
    });
    const keyPair: KeyPair = wrapKeyPair(
      createKeyring(result.publicKeyring),
      privateKeyring,
    );

    session.services = {
      realtime: realtime(),
      userId: result.userId,
      personalGroupId: result.personalGroupId,
      keyPair,
      symmetricKeyring,
      groupPasswordKey: () => undefined,
    };

    return session.services as ClientServices;
  }

  async function newUser() {
    const email = `${nanoid().toLowerCase()}@example.test`;
    const password = 'first password';

    const { getRegistrationValues } = await import(
      '../src/features/auth/register'
    );
    const derived = derive({ email, password });
    const values = await getRegistrationValues({
      derivedUserValues: derived,
    });

    server.signOut();
    await server.caller().users.account.register({
      ...values,
      email,
      loginHash: derived.loginHash,
    });
    await server.knex('users').where('id', values.userId).update({
      plan: 'pro',
    });

    return { email, password, ...values };
  }

  /**
   * Everything of the user's that is encrypted, read with the keys of this
   * session: it throws where a key no longer opens what it should.
   */
  async function read(services: ClientServices, pageId: string) {
    const graph = createComputedGraph(services);
    const groupId = await graph.pageGroupIds(pageId).getAsync();
    const pageKeyring = await graph
      .pageKeyrings(`${groupId}:${pageId}`)
      .getAsync();
    const user = await server
      .knex('users')
      .where('id', services.userId)
      .first();
    const own = (context: 'UserDefaultNote' | 'UserDefaultArrow') =>
      cipherContext(context, { userId: services.userId });

    expect(pageKeyring?.topLayer).toBe(DataLayer.Raw);

    return {
      groupId,
      title: bytesToText(
        pageKeyring!.decrypt(
          await services.realtime.hget(
            'page',
            pageId,
            'encrypted-relative-title',
          ),
          {
            padding: true,
            associatedData: cipherContext('PageRelativeTitle', { pageId }),
          },
        ),
      ),
      note: unpack(
        services.symmetricKeyring.decrypt(
          new Uint8Array(user.encrypted_default_note),
          { padding: true, associatedData: own('UserDefaultNote') },
        ),
      ),
      arrow: unpack(
        services.symmetricKeyring.decrypt(
          new Uint8Array(user.encrypted_default_arrow),
          { padding: true, associatedData: own('UserDefaultArrow') },
        ),
      ),
    };
  }

  /** A page under the main page of the user's personal group */
  async function newPage(
    services: ClientServices,
    user: Awaited<ReturnType<typeof newUser>>,
    title: string,
  ) {
    const { sealNewPage } = await import('../src/core/page-crypto');
    const pageId = nanoid();
    const content = await createComputedGraph(services)
      .groupContentKeyrings(user.groupId)
      .getAsync();
    const sealed = sealNewPage({
      pageId,
      groupContentKeyring: content!,
      relativeTitle: textToBytes(title),
      absoluteTitle: textToBytes(''),
    });

    await server.caller().pages.create({
      parentPageId: user.pageId,
      groupId: user.groupId,
      pageId,
      pageEncryptedSymmetricKeyring: sealed.encryptedKeyring,
      pageEncryptedRelativeTitle: sealed.encryptedRelativeTitle,
      pageEncryptedAbsoluteTitle: sealed.encryptedAbsoluteTitle,
    });

    return pageId;
  }

  it('changing the password keeps everything readable, under the new one only', async () => {
    const user = await newUser();
    const before = await read(
      await signIn(user.email, user.password),
      user.pageId,
    );

    const { changePassword } = await import(
      '../src/features/account/api/change-password'
    );

    await changePassword({
      oldPassword: user.password,
      newPassword: 'second password',
    });

    await expect(signIn(user.email, user.password)).rejects.toThrow(
      'Incorrect email or password.',
    );
    expect(
      await read(await signIn(user.email, 'second password'), user.pageId),
    ).toEqual(before);
  });

  it('rotating the account keys keeps everything readable', async () => {
    const user = await newUser();
    const services = await signIn(user.email, user.password);
    const before = await read(services, user.pageId);
    const oldKey = services.symmetricKeyring.content;

    const { rotateUserKeys } = await import(
      '../src/features/account/api/rotate-keys'
    );

    await rotateUserKeys({ password: user.password });

    const after = await signIn(user.email, user.password);

    expect(after.symmetricKeyring.content).not.toEqual(oldKey);
    expect(await read(after, user.pageId)).toEqual(before);
  });

  describe('a page keyring that was stored unwrapped', () => {
    const storedLayer = async (pageId: string) =>
      createSymmetricKeyring(
        new Uint8Array(
          (
            await server
              .knex('pages')
              .where('id', pageId)
              .first('encrypted_symmetric_keyring')
          ).encrypted_symmetric_keyring,
        ),
      ).topLayer;

    /** A user whose first page is as accounts made by an older version have it */
    async function oldUser() {
      const user = await newUser();
      const services = await signIn(user.email, user.password);
      const before = await read(services, user.pageId);
      const keyring = await createComputedGraph(services)
        .pageKeyrings(`${user.groupId}:${user.pageId}`)
        .getAsync();

      await server
        .knex('pages')
        .where('id', user.pageId)
        .update({
          encrypted_symmetric_keyring: Buffer.from(keyring!.wrappedValue),
        });
      expect(await storedLayer(user.pageId)).toBe(DataLayer.Raw);

      return { user, services, before };
    }

    async function seal(pageId: string) {
      const { sealReadablePageKeyrings } = await import('@deeplib/data');

      expect(
        await sealReadablePageKeyrings({
          knex: server.knex,
          apply: true,
          pageId,
        }),
      ).toMatchObject({ readable: 1, sealed: 1, failed: [] });
      expect(await storedLayer(pageId)).toBe(DataLayer.Asymmetric);
    }

    const rotateGroup = async (groupId: string) =>
      (await import('../src/features/groups/api/key-rotation')).rotateGroupKeys(
        { groupId },
      );

    it('is wrapped when the group keys are rotated', async () => {
      const { user, services, before } = await oldUser();

      await rotateGroup(user.groupId);

      expect(await storedLayer(user.pageId)).toBe(DataLayer.Symmetric);
      expect(await read(services, user.pageId)).toEqual(before);
    });

    it('is still opened by its owner once the server sealed it', async () => {
      const { user, services, before } = await oldUser();

      await seal(user.pageId);

      expect(await read(services, user.pageId)).toEqual(before);
    });

    it('is wrapped, once sealed, when the group keys are rotated', async () => {
      const { user, services, before } = await oldUser();

      await seal(user.pageId);
      await rotateGroup(user.groupId);

      expect(await storedLayer(user.pageId)).toBe(DataLayer.Symmetric);
      expect(await read(services, user.pageId)).toEqual(before);
    });

    it('is still opened, once sealed, after the account changes its password and keys', async () => {
      const { user, before } = await oldUser();

      await seal(user.pageId);

      const { changePassword } = await import(
        '../src/features/account/api/change-password'
      );
      const { rotateUserKeys } = await import(
        '../src/features/account/api/rotate-keys'
      );

      await changePassword({
        oldPassword: user.password,
        newPassword: 'second password',
      });
      await signIn(user.email, 'second password');
      await rotateUserKeys({ password: 'second password' });

      expect(
        await read(await signIn(user.email, 'second password'), user.pageId),
      ).toEqual(before);
    });
  });

  it('rotating the group keys keeps its pages readable', async () => {
    const user = await newUser();
    const services = await signIn(user.email, user.password);
    const before = await read(services, user.pageId);
    const column = () =>
      server
        .knex('groups')
        .where('id', user.groupId)
        .first('encrypted_content_keyring');
    const oldContentKeyring = await column();

    const { rotateGroupKeys } = await import(
      '../src/features/groups/api/key-rotation'
    );

    await rotateGroupKeys({ groupId: user.groupId });

    expect(await column()).not.toEqual(oldContentKeyring);
    expect(await read(services, user.pageId)).toEqual(before);
  });

  /**
   * A private group of one user's, with a page, and a second user who was
   * invited to it and accepted.
   */
  async function sharedGroup() {
    const owner = await newUser();
    const guest = await newUser();
    const services = await signIn(owner.email, owner.password);

    const groupId = nanoid();

    const { movePage } = await import('../src/features/pages/api/move');
    const sharedPageId = await newPage(services, owner, 'Plans');

    await movePage({
      pageId: sharedPageId,
      destGroupId: groupId,
      setAsMainPage: false,
      groupCreation: {
        groupName: 'Team',
        groupMemberName: 'Owner',
        groupIsPublic: false,
      },
    });

    const moved = await read(services, sharedPageId);

    const { sendJoinInvitation } = await import(
      '../src/features/groups/api/join-invitations/send'
    );

    await sendJoinInvitation({
      groupId: moved.groupId,
      inviteeUserId: guest.userId,
      inviteeRole: 'admin',
      inviteeUserName: 'Guest',
    });

    const { acceptJoinInvitation } = await import(
      '../src/features/groups/api/join-invitations/accept'
    );

    await signIn(guest.email, guest.password);
    await acceptJoinInvitation({
      groupId: moved.groupId,
      userName: 'Guest',
    });

    return { owner, guest, pageId: sharedPageId, groupId: moved.groupId };
  }

  /** What of a shared group a member reads */
  async function readGroup(
    services: ClientServices,
    group: { groupId: string; pageId: string },
    userIds: string[],
  ) {
    const { decryptPageTitle } = await import('../src/core/page-crypto');
    const graph = createComputedGraph(services);
    const name = await graph.groupNames(group.groupId).getAsync();
    const members = await Promise.all(
      userIds.map(
        async (userId) =>
          (
            await graph
              .groupMemberNames(`${group.groupId}:${userId}`)
              .getAsync()
          ).text,
      ),
    );
    const keyring = await graph
      .pageKeyrings(`${group.groupId}:${group.pageId}`)
      .getAsync();

    return {
      name: name.text,
      members,
      title: bytesToText(
        decryptPageTitle(
          keyring!,
          group.pageId,
          'relative',
          await services.realtime.hget(
            'page',
            group.pageId,
            'encrypted-relative-title',
          ),
        ),
      ),
      pageKeys: keyring?.topLayer,
    };
  }

  it('a member who was invited reads the group, also after a rotation', async () => {
    const group = await sharedGroup();
    const { owner, guest } = group;
    const users = [owner.userId, guest.userId];
    const expected = {
      name: 'Team',
      members: ['Owner', 'Guest'],
      title: 'Plans',
      pageKeys: DataLayer.Raw,
    };

    expect(
      await readGroup(await signIn(guest.email, guest.password), group, users),
    ).toEqual(expected);

    const { rotateGroupKeys } = await import(
      '../src/features/groups/api/key-rotation'
    );

    await signIn(owner.email, owner.password);
    await rotateGroupKeys({ groupId: group.groupId });

    for (const user of [owner, guest]) {
      expect(
        await readGroup(await signIn(user.email, user.password), group, users),
      ).toEqual(expected);
    }
  });

  it('a removed member does not get the new keys', async () => {
    const group = await sharedGroup();
    const { owner, guest } = group;

    const { removeGroupUser } = await import(
      '../src/features/groups/api/remove-user'
    );
    const { rotateGroupKeys } = await import(
      '../src/features/groups/api/key-rotation'
    );

    // What the guest could keep from the time they were a member
    const oldAccessKeyring = (await createComputedGraph(
      await signIn(guest.email, guest.password),
    )
      .groupAccessKeyrings(group.groupId)
      .getAsync())!;
    const contentKeyring = async () =>
      createSymmetricKeyring(
        new Uint8Array(
          (
            await server
              .knex('groups')
              .where('id', group.groupId)
              .first('encrypted_content_keyring')
          ).encrypted_content_keyring,
        ),
      );
    const open = async (accessKeyring: SymmetricKeyring) =>
      (await contentKeyring()).unwrapSymmetric(accessKeyring, {
        associatedData: cipherContext('GroupContentKeyring', {
          groupId: group.groupId,
        }),
      });

    await expect(open(oldAccessKeyring)).resolves.toBeDefined();

    await signIn(owner.email, owner.password);
    await removeGroupUser({ groupId: group.groupId, patientId: guest.userId });
    await rotateGroupKeys({ groupId: group.groupId });

    await expect(open(oldAccessKeyring)).rejects.toThrow();
    expect(
      await readGroup(await signIn(owner.email, owner.password), group, [
        owner.userId,
      ]),
    ).toMatchObject({ name: 'Team', members: ['Owner'], title: 'Plans' });

    const outside = createComputedGraph(
      await signIn(guest.email, guest.password),
    );
    const keyring = await outside
      .pageKeyrings(`${group.groupId}:${group.pageId}`)
      .getAsync();

    expect(keyring?.topLayer).not.toBe(DataLayer.Raw);
  });

  it('moving a page to a new group takes its content along', async () => {
    const user = await newUser();
    const services = await signIn(user.email, user.password);

    const { encryptDocUpdate, decryptDocUpdate } = await import(
      '../src/core/page-crypto'
    );
    const pageId = await newPage(services, user, 'Travels');

    const keyringOfPage = async () => {
      const graph = createComputedGraph(services);
      const groupId = await graph.pageGroupIds(pageId).getAsync();

      return (await graph.pageKeyrings(`${groupId}:${pageId}`).getAsync())!;
    };
    const { Y } = await import('@syncedstore/core');
    const doc = new Y.Doc();
    doc.getMap('text').set('line', 'written before the move');

    await server.knex('page_updates').insert({
      page_id: pageId,
      index: 0,
      encrypted_data: Buffer.from(
        encryptDocUpdate(
          await keyringOfPage(),
          pageId,
          Y.encodeStateAsUpdateV2(doc),
        ),
      ),
    });

    const { movePage } = await import('../src/features/pages/api/move');
    const destGroupId = nanoid();

    await movePage({
      pageId,
      destGroupId,
      setAsMainPage: false,
      groupCreation: {
        groupName: 'Elsewhere',
        groupMemberName: 'Me',
        groupIsPublic: false,
      },
    });

    const moved = await read(services, pageId);

    // The group is made with its own id
    expect(moved.groupId).not.toBe(user.groupId);
    expect(moved.title).toBe('Travels');

    const [row] = await server.knex('page_updates').where('page_id', pageId);
    const stored = new Y.Doc();

    Y.applyUpdateV2(
      stored,
      decryptDocUpdate(
        await keyringOfPage(),
        pageId,
        new Uint8Array(row.encrypted_data),
      ),
    );

    expect(stored.getMap('text').get('line')).toBe('written before the move');
  });
});
