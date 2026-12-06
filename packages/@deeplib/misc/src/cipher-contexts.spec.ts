import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import { cipherContext } from './cipher-contexts';

describe('a cipher context', () => {
  it('is the context, then the ids in the order they are written (the associated data is JSON)', () => {
    expect(JSON.stringify(cipherContext('PageKeyring', { pageId: 'p' }))).toBe(
      '{"context":"PageKeyring","pageId":"p"}',
    );
    expect(
      JSON.stringify(
        cipherContext('GroupJoinRequestUserNameForUser', {
          userId: 'u',
          groupId: 'g',
        }),
      ),
    ).toBe(
      '{"context":"GroupJoinRequestUserNameForUser","userId":"u","groupId":"g"}',
    );
  });

  it('has no ids for what belongs to no one in particular', () => {
    expect(cipherContext('Clipboard')).toEqual({ context: 'Clipboard' });
  });

  it('refuses, at compile time, a missing or foreign id', () => {
    // @ts-expect-error a page context needs a pageId
    cipherContext('PageKeyring', {});
    // @ts-expect-error not a context
    cipherContext('PageKeyrings', { pageId: 'p' });
    // @ts-expect-error a context without ids takes none
    cipherContext('Clipboard', { pageId: 'p' });
  });
});

describe('where the contexts are written', () => {
  it('only through cipherContext: no app or package builds one by hand', () => {
    const root = path.join(__dirname, '../../../..');
    const found: string[] = [];

    const walk = (dir: string) => {
      if (!existsSync(dir)) {
        return;
      }

      for (const name of readdirSync(dir)) {
        if (['node_modules', 'dist', '.output', 'test', 'e2e'].includes(name)) {
          continue;
        }

        const file = path.join(dir, name);

        if (statSync(file).isDirectory()) {
          walk(file);
        } else if (
          /\.(ts|vue)$/.test(name) &&
          !name.endsWith('.spec.ts') &&
          !file.endsWith('cipher-contexts.ts') &&
          /\bcontext:\s*'/.test(readFileSync(file, 'utf8'))
        ) {
          found.push(path.relative(root, file));
        }
      }
    };

    for (const group of ['apps', 'packages']) {
      for (const entry of readdirSync(path.join(root, group))) {
        const dir = path.join(root, group, entry);

        if (group === 'packages' && entry.startsWith('@')) {
          for (const sub of readdirSync(dir)) {
            walk(path.join(dir, sub, 'src'));
          }
        } else if (statSync(dir).isDirectory()) {
          walk(path.join(dir, 'src'));
        }
      }
    }

    expect(found).toEqual([]);
  });
});
