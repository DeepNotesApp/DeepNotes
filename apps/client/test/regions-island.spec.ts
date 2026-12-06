import { describe, expect, it } from 'vitest';

import {
  getIslandRegions,
  getIslandRoot,
} from '../src/features/canvas/regions/region';

/**
 * A region as the island rules see it (a page, or a note with a container).
 * `islandRoot` and `islandRegions` are computed like the app does.
 */
interface FakeRegion {
  type: 'page' | 'note';
  name: string;
  react: any;
}

function region(
  name: string,
  parent?: FakeRegion,
  container: { spatial?: boolean; overflow?: boolean; enabled?: boolean } = {},
): FakeRegion {
  const self: FakeRegion = {
    type: parent ? 'note' : 'page',
    name,
    react: {
      region: parent,
      notes: [] as FakeRegion[],
      container: {
        spatial: container.spatial ?? false,
        overflow: container.overflow ?? false,
      },
      collab: { container: { enabled: container.enabled ?? true } },
      get islandRoot() {
        return getIslandRoot(self as any);
      },
      get islandRegions() {
        return getIslandRegions(self as any);
      },
    },
  };

  parent?.react.notes.push(self);

  return self;
}

const names = (regions: Iterable<FakeRegion>) =>
  [...regions].map((r) => r.name).sort();

describe('islands: notes that lay out together', () => {
  it('the page is the root of its own island', () => {
    const page = region('page');

    expect(getIslandRoot(page as any)).toBe(page);
  });

  it('nested containers share the island of the page', () => {
    const page = region('page');
    const a = region('a', page);
    const b = region('b', a);

    expect(getIslandRoot(a as any)).toBe(page);
    expect(getIslandRoot(b as any)).toBe(page);
    expect(names(getIslandRegions(page as any))).toEqual(['a', 'b', 'page']);
    // Asking any member gives the island's regions
    expect(names(getIslandRegions(b as any))).toEqual(['a', 'b', 'page']);
  });

  it('a list container that scrolls (overflow) starts an island for what is inside it', () => {
    const page = region('page');
    const list = region('list', page, { overflow: true });
    const inner = region('inner', list);

    expect(getIslandRoot(list as any)).toBe(page);
    expect(getIslandRoot(inner as any)).toBe(list);
    // The scrolling list is left out of the page's island
    expect(names(getIslandRegions(page as any))).toEqual(['page']);
  });

  it('overflow does not split a spatial container', () => {
    const page = region('page');
    const canvas = region('canvas', page, { spatial: true, overflow: true });
    const inner = region('inner', canvas);

    expect(getIslandRoot(inner as any)).toBe(page);
  });

  it('notes without a container have no children to follow', () => {
    const page = region('page');
    const plain = region('plain', page, { enabled: false });
    region('ghost', plain);

    expect(names(getIslandRegions(page as any))).toEqual(['page']);
  });
});
