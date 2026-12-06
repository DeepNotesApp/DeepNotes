import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/**
 * The parts of the page are built in `Page`, and each one declares in its
 * `type PageDeps = Pick<Page, ...>` the parts of the page it uses. This reads
 * those declarations: the page's parts must not depend on each other in a
 * circle, and what a part declares must be what it uses.
 */
const canvas = path.resolve(__dirname, '../src/features/canvas');
const read = (file: string) => readFileSync(path.join(canvas, file), 'utf8');

const page = read('page.ts');

/** property of the page -> file of its class */
const parts = new Map<string, string>();

for (const [, prop, cls] of page.matchAll(/this\.(\w+) = new (\w+)\(/g)) {
  const file = page.match(
    new RegExp(`import \\{ ${cls} \\} from '\\./([^']+)'`),
  )?.[1];

  if (file != null) {
    parts.set(prop, `${file}.ts`);
  }
}

/** Files that share a part's `PageDeps` besides the one that declares it. */
const sharing: Record<string, string[]> = {
  collab: ['collab/presence.ts', 'collab/websocket.ts'],
};

const declared = new Map<string, Set<string>>();
const used = new Map<string, Set<string>>();

for (const [prop, file] of parts) {
  const source = read(file);
  const decl = source.match(/type PageDeps = Pick<\s*Page,\s*([^;]*?)>;/s);

  if (decl == null) {
    continue;
  }

  declared.set(
    prop,
    new Set([...decl[1].matchAll(/'(\w+)'/g)].map((m) => m[1])),
  );

  const text = [source, ...(sharing[prop] ?? []).map(read)].join('\n');

  const uses = new Set(
    [...text.matchAll(/\bpage\.([A-Za-z_]\w*)/g)].map((m) => m[1]),
  );

  if (/page\[`\$\{[^}]+\}s`\]/.test(source)) {
    uses.add('notes');
    uses.add('arrows');
  }

  uses.delete('value');
  used.set(prop, uses);
}

function cycles(): string[][] {
  const graph = new Map<string, string[]>();

  for (const [prop, deps] of declared) {
    graph.set(
      prop,
      [...deps].filter((dep) => parts.has(dep) && dep !== prop),
    );
  }

  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const found: string[][] = [];
  let counter = 0;

  const visit = (node: string) => {
    index.set(node, counter);
    low.set(node, counter);
    counter++;
    stack.push(node);
    onStack.add(node);

    for (const next of graph.get(node) ?? []) {
      if (!graph.has(next)) {
        continue;
      }

      if (!index.has(next)) {
        visit(next);
        low.set(node, Math.min(low.get(node)!, low.get(next)!));
      } else if (onStack.has(next)) {
        low.set(node, Math.min(low.get(node)!, index.get(next)!));
      }
    }

    if (low.get(node) === index.get(node)) {
      const group: string[] = [];
      let top: string;

      do {
        top = stack.pop()!;
        onStack.delete(top);
        group.push(top);
      } while (top !== node);

      if (group.length > 1) {
        found.push(group.sort());
      }
    }
  };

  for (const node of graph.keys()) {
    if (!index.has(node)) {
      visit(node);
    }
  }

  return found;
}

describe('the notes and arrows', () => {
  it('declare in ElemPage exactly what they use of the page', () => {
    const decl = read('elems/elem.ts').match(
      /type ElemPage = Pick<\s*Page,\s*([^;]*?)>;/s,
    );
    const names = new Set([...decl![1].matchAll(/'(\w+)'/g)].map((m) => m[1]));

    const text = [
      'elems/elem.ts',
      'notes/note.ts',
      'notes/note-style.ts',
      'arrows/arrow.ts',
      'arrows/arrow-style.ts',
      'notes/DisplayNote.vue',
      'arrows/DisplayArrow.vue',
    ]
      .map(read)
      .join('\n');

    const uses = new Set(
      [...text.matchAll(/\bpage\.([A-Za-z_]\w*)/g)].map((m) => m[1]),
    );

    expect(names.size).toBeGreaterThan(10);
    expect([...names].filter((n) => !uses.has(n))).toEqual([]);
  });
});

describe('the parts of a page', () => {
  it('finds them', () => {
    expect(parts.size).toBeGreaterThan(20);
    expect(declared.size).toBeGreaterThan(15);
  });

  it('declare what they use, no more and no less', () => {
    for (const [prop, names] of declared) {
      expect({
        prop,
        extra: [...names].filter((n) => !used.get(prop)!.has(n)),
      }).toEqual({
        prop,
        extra: [],
      });
    }
  });

  it('do not depend on each other in a circle', () => {
    expect(cycles()).toEqual([]);
  });
});
