import { describe, expect, it } from 'vitest';

import { PagePath } from '../src/features/pages/page-path';
import type { PagePathSource } from '../src/features/pages/page-path';

function setup(source: Partial<PagePathSource> = {}) {
  const errors: unknown[] = [];

  const path = new PagePath({
    source: {
      loggedIn: () => true,
      load: async (pageId) => ['root', pageId],
      rootPageId: async () => 'root',
      onError: (error) => errors.push(error),
      ...source,
    },
  });

  return { path, errors };
}

describe('PagePath', () => {
  it('asks the server for the path of a page that arrives from nowhere', async () => {
    const { path } = setup({ load: async () => ['root', 'a', 'b'] });

    await path.enter('b');

    expect(path.ids).toEqual(['root', 'a', 'b']);
  });

  it('continues from the parent when the page comes from one on the path', async () => {
    const { path } = setup({ load: async () => ['root', 'a', 'b', 'c'] });

    await path.enter('b');
    await path.enter('x', 'a');

    expect(path.ids).toEqual(['root', 'a', 'x']);
  });

  it('keeps the path when the page is already on it', async () => {
    const { path } = setup({ load: async () => ['root', 'a', 'b'] });

    await path.enter('b');
    await path.enter('a');

    expect(path.ids).toEqual(['root', 'a', 'b']);
  });

  it('starts a path of its own when the server cannot answer', async () => {
    const { path, errors } = setup({
      load: async () => {
        throw new Error('offline');
      },
    });

    await path.enter('a');

    expect(path.ids).toEqual(['root', 'a']);
    expect(errors).toHaveLength(1);
  });

  it('has only the page itself when logged out, and never asks', async () => {
    const { path } = setup({
      loggedIn: () => false,
      load: async () => {
        throw new Error('must not be called');
      },
    });

    await path.enter('a');

    expect(path.ids).toEqual(['a']);
  });

  it('ignores an old answer that arrives after a newer page', async () => {
    let release!: (path: string[]) => void;
    const slow = new Promise<string[]>((resolve) => (release = resolve));

    const { path } = setup({
      load: (pageId) =>
        pageId === 'old' ? slow : Promise.resolve(['root', pageId]),
    });

    const first = path.enter('old');
    await path.enter('new');

    release(['root', 'old']);
    await first;

    expect(path.ids).toEqual(['root', 'new']);
  });

  it('tells neighbours and ends', async () => {
    const { path } = setup({ load: async () => ['root', 'a', 'b'] });

    await path.enter('b');

    expect(path.first).toBe('root');
    expect(path.last).toBe('b');
    expect(path.before('a')).toBe('root');
    expect(path.before('root')).toBeUndefined();
    expect(path.after('a')).toBe('b');
    expect(path.after('b')).toBeUndefined();
    expect(path.after('unknown')).toBeUndefined();
    expect(path.indexOf('a')).toBe(1);
    expect(path.indexOf(undefined)).toBe(-1);
  });
});
