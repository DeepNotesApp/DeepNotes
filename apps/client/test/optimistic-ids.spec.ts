import { computed, reactive } from 'vue';
import { describe, expect, it } from 'vitest';

import { OptimisticIds } from '../src/features/pages/optimistic-ids';

function setup(initial?: string[]) {
  const server = reactive<{ ids?: string[] }>({ ids: initial });
  const list = new OptimisticIds({ server: () => server.ids });

  return { server, list };
}

describe('OptimisticIds', () => {
  it('reads the server list, or nothing before it arrives', () => {
    const { server, list } = setup();

    expect(list.ids).toEqual([]);

    server.ids = ['a', 'b'];

    expect(list.ids).toEqual(['a', 'b']);
  });

  it('shows the override while the server list is the one it was made on', () => {
    const { list } = setup(['a', 'b']);

    list.bump('b');

    expect(list.ids).toEqual(['b', 'a']);
    expect(list.ids).toEqual(['b', 'a']);
  });

  it('lets the server win once its list changes', () => {
    const { server, list } = setup(['a', 'b']);

    list.bump('b');
    server.ids = ['c'];

    expect(list.ids).toEqual(['c']);

    // and it does not come back if the server returns to an older list
    server.ids = ['a', 'b'];

    expect(list.ids).toEqual(['a', 'b']);
  });

  it('survives a server list that changes in place to the same values', () => {
    const { server, list } = setup(['a', 'b']);

    list.bump('b');
    server.ids = ['a', 'b'];

    expect(list.ids).toEqual(['b', 'a']);
  });

  it('notices in-place changes of the server list', () => {
    const { server, list } = setup(['a', 'b']);

    list.bump('b');
    server.ids!.push('c');

    expect(list.ids).toEqual(['a', 'b', 'c']);
  });

  it('removes, clears and tells membership', () => {
    const { list } = setup(['a', 'b', 'c']);

    list.remove(['a', 'c']);

    expect(list.ids).toEqual(['b']);
    expect(list.includes('b')).toBe(true);
    expect(list.includes('a')).toBe(false);

    list.clear();

    expect(list.ids).toEqual([]);
  });

  it('writes nothing while being read, and a computed over it tracks both sides', () => {
    const { server, list } = setup(['a']);
    let runs = 0;
    const first = computed(() => (runs++, list.ids[0]));

    expect(first.value).toBe('a');

    list.bump('z');
    expect(first.value).toBe('z');

    server.ids = ['q'];
    expect(first.value).toBe('q');
    expect(runs).toBe(3);
  });
});
