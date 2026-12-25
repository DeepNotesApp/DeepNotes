import {
  createKeyring,
  createPrivateKeyring,
  createSymmetricKeyring,
  DataLayer,
  sealKeyring,
  wrapKeyPair,
} from '@stdlib/crypto';
import { textToBytes } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, describe, expect, it } from 'vitest';

import type { ClientServices } from '../src/core/services';

type Row = Record<string, Uint8Array | string | boolean | undefined>;

/** A realtime client over plain tables: `tables[table][id][field]`. */
function fakeRealtime(tables: Record<string, Record<string, Row>>) {
  const hgetAsync = async (table: string, id: string, field: string) =>
    tables[table]?.[id]?.[field];

  return {
    // Writes land in the same tables, as the real client's do once synced
    hset(table: string, id: string, field: string, value: Row[string]) {
      ((tables[table] ??= {})[id] ??= {})[field] = value;
    },
    globalCtx: {
      hget: (table: string, id: string, field: string) =>
        tables[table]?.[id]?.[field],
      hgetAsync,
      async mhgetCoalesceAsync(items: [string, string, string][]) {
        for (const [table, id, field] of items) {
          const value = await hgetAsync(table, id, field);

          if (value != null) {
            return value;
          }
        }
      },
    },
  } as unknown as ClientServices['realtime'];
}

const services = (tables: Record<string, Record<string, Row>>) =>
  ({
    realtime: fakeRealtime(tables),
    userId: 'user-1',
    personalGroupId: 'personal',
    groupPasswordKey: () => undefined,
  }) as unknown as ClientServices;

describe('the computed graph over a fake realtime client', () => {
  let createComputedGraph: typeof import('../src/core/computed/graph').createComputedGraph;

  beforeAll(async () => {
    await sodium.ready;

    ({ createComputedGraph } = await import('../src/core/computed/graph'));
  });

  it('finds the group of a page, and nothing for no page', async () => {
    const graph = createComputedGraph(
      services({ page: { p1: { 'group-id': 'g1' } } }),
    );

    expect(await graph.pageGroupIds('p1').getAsync()).toBe('g1');
    expect(await graph.pageGroupIds('unknown').getAsync()).toBeUndefined();
    expect(await graph.pageGroupIds(undefined).getAsync()).toBeUndefined();
  });

  it('unwraps the page keyring through the group keyrings it depends on', async () => {
    const groupId = 'g1';
    const pageId = 'p1';

    // A public group: its access keyring is stored as is
    const access = createSymmetricKeyring();
    const content = createSymmetricKeyring();
    const pageKeyring = createSymmetricKeyring();

    const wrappedContent = content.wrapSymmetric(access, {
      associatedData: { context: 'GroupContentKeyring', groupId },
    });
    const wrappedPage = pageKeyring.wrapSymmetric(content, {
      associatedData: { context: 'PageKeyring', pageId },
    });

    const graph = createComputedGraph(
      services({
        group: {
          [groupId]: {
            'access-keyring': access.wrappedValue,
            'encrypted-content-keyring': wrappedContent.wrappedValue,
          },
        },
        page: {
          [pageId]: {
            'encrypted-symmetric-keyring': wrappedPage.wrappedValue,
          },
        },
      }),
    );

    const result = await graph.pageKeyrings(`${groupId}:${pageId}`).getAsync();

    expect(result?.topLayer).toBe(DataLayer.Raw);
    expect(result?.value).toEqual(pageKeyring.value);
  });

  describe('a page keyring that the server sealed to the group', () => {
    const newKeyPair = () => {
      const pair = sodium.crypto_box_keypair();

      return wrapKeyPair(
        createKeyring(pair.publicKey),
        createPrivateKeyring(pair.privateKey),
      );
    };

    async function setup() {
      const groupId = 'g1';
      const pageId = 'p1';
      const user = newKeyPair();
      const pair = sodium.crypto_box_keypair();
      const access = createSymmetricKeyring();
      const internal = createSymmetricKeyring();
      const pageKeyring = createSymmetricKeyring();

      const tables = {
        group: {
          [groupId]: {
            'encrypted-content-keyring': createSymmetricKeyring().wrapSymmetric(
              access,
              { associatedData: { context: 'GroupContentKeyring', groupId } },
            ).wrappedValue,
            'encrypted-private-keyring': createPrivateKeyring(
              pair.privateKey,
            ).wrapSymmetric(internal, {
              associatedData: { context: 'GroupPrivateKeyring', groupId },
            }).wrappedValue,
          },
        },
        'group-member': {
          [`${groupId}:user-1`]: {
            'encrypted-access-keyring': access.wrapAsymmetric(
              user,
              user.publicKey,
            ).wrappedValue,
            'encrypted-internal-keyring': internal.wrapAsymmetric(
              user,
              user.publicKey,
            ).wrappedValue,
          },
        },
        page: {
          [pageId]: {
            'encrypted-symmetric-keyring': await sealKeyring(
              pageKeyring.wrappedValue,
              createKeyring(pair.publicKey).wrappedValue,
            ),
          },
        },
      };

      const open = (keyPair: typeof user) =>
        createComputedGraph({
          ...services(tables),
          keyPair,
        } as ClientServices)
          .pageKeyrings(`${groupId}:${pageId}`)
          .getAsync();

      return { user, pageKeyring, open };
    }

    it('is opened by a member', async () => {
      const { user, pageKeyring, open } = await setup();
      const result = await open(user);

      expect(result?.topLayer).toBe(DataLayer.Raw);
      expect(result?.value).toEqual(pageKeyring.value);
    });

    it('stays locked for anyone else', async () => {
      const { open } = await setup();

      expect((await open(newKeyPair()))?.topLayer).toBe(DataLayer.Asymmetric);
    });
  });

  it('gives no keyring for a missing group or page', async () => {
    const graph = createComputedGraph(services({}));

    expect(
      await graph.groupAccessKeyrings(undefined).getAsync(),
    ).toBeUndefined();
    expect(await graph.groupAccessKeyrings('nope').getAsync()).toBeUndefined();
    expect(await graph.pageKeyrings('nope:nope').getAsync()).toBeUndefined();
  });

  it('keeps one graph per set of services: nothing is shared between them', async () => {
    const a = createComputedGraph(
      services({ page: { p: { 'group-id': 'A' } } }),
    );
    const b = createComputedGraph(
      services({ page: { p: { 'group-id': 'B' } } }),
    );

    expect(await a.pageGroupIds('p').getAsync()).toBe('A');
    expect(await b.pageGroupIds('p').getAsync()).toBe('B');
  });
  describe('page titles', () => {
    const groupId = 'g1';
    const pageId = 'p1';

    /** A public group with one page whose two titles are stored encrypted. */
    function setup(titles: { absolute?: string; relative?: string }) {
      const access = createSymmetricKeyring();
      const content = createSymmetricKeyring();
      const pageKeyring = createSymmetricKeyring();

      const encrypt = (text: string, context: string) =>
        pageKeyring.encrypt(textToBytes(text), {
          padding: true,
          associatedData: { context, pageId },
        });

      const graph = createComputedGraph(
        services({
          group: {
            [groupId]: {
              'access-keyring': access.wrappedValue,
              'encrypted-content-keyring': content.wrapSymmetric(access, {
                associatedData: { context: 'GroupContentKeyring', groupId },
              }).wrappedValue,
            },
          },
          page: {
            [pageId]: {
              'group-id': groupId,
              'encrypted-symmetric-keyring': pageKeyring.wrapSymmetric(
                content,
                { associatedData: { context: 'PageKeyring', pageId } },
              ).wrappedValue,
              'encrypted-absolute-title': titles.absolute
                ? encrypt(titles.absolute, 'PageAbsoluteTitle')
                : undefined,
              // Stored under the wrong context on purpose when asked to
              'encrypted-relative-title': titles.relative
                ? encrypt(titles.relative, 'PageRelativeTitle')
                : undefined,
            },
          },
        }),
      );

      return graph;
    }

    /** Titles read the keyring through reactive dependencies: let them load. */
    async function load(graph: ReturnType<typeof setup>) {
      await graph.pageKeyrings(`${groupId}:${pageId}`).getAsync();
      await graph.pageGroupIds(pageId).getAsync();
    }

    it('decrypts the absolute and the relative title with their own context', async () => {
      const graph = setup({ absolute: 'Full name', relative: 'Short' });
      await load(graph);

      expect(await graph.pageAbsoluteTitles(pageId).getAsync()).toEqual({
        text: 'Full name',
        status: 'success',
      });
      expect(await graph.pageRelativeTitles(pageId).getAsync()).toEqual({
        text: 'Short',
        status: 'success',
      });
    });

    it('names a page by its id when no title is stored', async () => {
      const graph = setup({});
      await load(graph);

      expect(await graph.pageAbsoluteTitles(pageId).getAsync()).toEqual({
        text: `[Page ${pageId}]`,
        status: 'unknown',
      });
      expect(
        (await graph.pageAbsoluteTitles(undefined).getAsync()).status,
      ).toBe('unknown');
    });
  });
});
