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

vi.mock('../src/core/services', () => ({
  clientServices: () => session.services,
}));
vi.mock('../src/core/stores', () => ({
  authStore: () => ({ userId: session.services.userId }),
  pagesStore: () => ({ dict: {} }),
}));
vi.mock('../src/shared/utils/misc', () => ({
  asyncDialog: () => Promise.reject(new Error('No dialog was expected.')),
}));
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
      takeGroupContentKeyring: () => undefined,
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

  it('moving a page to a new group takes its content along', async () => {
    const user = await newUser();
    const services = await signIn(user.email, user.password);

    const { sealNewPage, encryptDocUpdate, decryptDocUpdate } = await import(
      '../src/core/page-crypto'
    );
    const { createComputedGraph: graphOf } = await import(
      '../src/core/computed/graph'
    );

    const pageId = nanoid();
    const content = await graphOf(services)
      .groupContentKeyrings(user.groupId)
      .getAsync();
    const sealed = sealNewPage({
      pageId,
      groupContentKeyring: content!,
      relativeTitle: textToBytes('Travels'),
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
