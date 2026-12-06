import { createSymmetricKeyring, DataLayer } from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { ClientServices } from '../src/code/services';

// The page code reads these auto-imported globals; the graph itself reads none
// of `internals`, which is what this spec checks by never defining it.
vi.stubGlobal('mainLogger', {
  sub: () => ({ info() {}, warn() {}, error() {} }),
});
vi.stubGlobal('pagesStore', () => ({ dict: {} }));

type Row = Record<string, Uint8Array | string | boolean | undefined>;

/** A realtime client over plain tables: `tables[table][id][field]`. */
function fakeRealtime(tables: Record<string, Record<string, Row>>) {
  const hgetAsync = async (table: string, id: string, field: string) =>
    tables[table]?.[id]?.[field];

  return {
    globalCtx: {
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
  }) as unknown as ClientServices;

describe('the computed graph over a fake realtime client', () => {
  let createComputedGraph: typeof import('../src/code/pages/computed/graph').createComputedGraph;

  beforeAll(async () => {
    await sodium.ready;

    ({ createComputedGraph } = await import(
      '../src/code/pages/computed/graph'
    ));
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
});
