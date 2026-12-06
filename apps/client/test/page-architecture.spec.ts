import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import {
  canvas,
  cycles,
  declared,
  membersOf,
  parse,
  parts,
  used,
  usageIn,
} from './support/page-graph';

/**
 * Each part of the page (selection, dragging, the camera...) declares, on its
 * `readonly page` member, the type of page it works with: `Pick<Page, ...>`, or
 * an interface that narrows member by member (`NoteDragging`). The compiler
 * rejects a part that uses what it did not declare. This spec rejects the
 * opposite, and reads the code as syntax (not text), so `page.x`,
 * `page['x']` and `const { x } = page` count alike:
 *
 * - a part declares only what it uses, at the page's level and one level
 *   down (`page.selection.add` for a declared `Pick<PageSelection, 'add'>`);
 * - the parts do not depend on each other in a circle;
 * - a part does not hand the whole page to someone else, which would make its
 *   declaration a lie.
 */

describe('the notes and arrows', () => {
  it('declare in ElemPage exactly what they use of the page', () => {
    const source = parse('elems/elem.ts');
    const alias = source.statements.find(
      (s): s is ts.TypeAliasDeclaration =>
        ts.isTypeAliasDeclaration(s) && s.name.text === 'ElemPage',
    )!;
    const names = new Set(membersOf(alias.type)!.keys());

    const uses = new Set<string>();

    for (const file of [
      'elems/elem.ts',
      'notes/note.ts',
      'notes/note-style.ts',
      'arrows/arrow.ts',
      'arrows/arrow-style.ts',
    ]) {
      usageIn(file).members.forEach((_, member) => uses.add(member));
    }

    // The views are Vue files: read as text
    for (const file of ['notes/DisplayNote.vue', 'arrows/DisplayArrow.vue']) {
      const text = readFileSync(path.join(canvas, file), 'utf8');

      for (const m of text.matchAll(/\bpage\.([A-Za-z_]\w*)/g)) {
        uses.add(m[1]);
      }
    }

    expect(names.size).toBeGreaterThan(5);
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
      const usage = used.get(prop)!;

      expect({
        prop,
        extra: [...names.keys()].filter((n) => !usage.members.has(n)),
        extraInner: [...names]
          .filter(([, inner]) => inner != null)
          .flatMap(([member, inner]) =>
            [...inner!]
              .filter((i) => !usage.members.get(member)?.has(i))
              .map((i) => `${member}.${i}`),
          ),
      }).toEqual({ prop, extra: [], extraInner: [] });
    }
  });

  it('keep the page to themselves', () => {
    expect(
      [...used].map(([prop, usage]) => ({ prop, escapes: usage.escapes })),
    ).toEqual([...used.keys()].map((prop) => ({ prop, escapes: [] })));
  });

  it('do not depend on each other in a circle', () => {
    expect(cycles()).toEqual([]);
  });
});

/**
 * The layers of the page, lowest first. A part depends on its own layer or the
 * ones below, never above: what sits at the bottom (the document, the space)
 * knows nothing of what is done with it. Notes and arrows (`ElemPage`) sit in
 * the entities layer, so they cannot reach selection, dragging or the other
 * controllers; they ask through `ElemState`, which the page answers.
 */
const layers: Record<string, string[]> = {
  document: ['collab'],
  space: ['camera', 'sizes', 'pos', 'rects', 'display'],
  entities: ['root', 'regions', 'notes', 'arrows', 'elems'],
  state: ['selection', 'activeElem', 'activeRegion', 'editing', 'undoRedo'],
  controllers: [
    'serialization',
    'panning',
    'zooming',
    'pinching',
    'clickSelection',
    'boxSelection',
    'deleting',
    'clipboard',
    'findAndReplace',
    'creation',
    'dragging',
    'cloning',
    'resizing',
    'aligning',
    'arrowCreation',
    'arrowGrabbing',
  ],
};

const rank = new Map(
  Object.keys(layers).flatMap((name, index) =>
    layers[name].map((part) => [part, index] as const),
  ),
);

describe('the layers of the page', () => {
  it('place every part', () => {
    expect([...parts.keys()].filter((p) => !rank.has(p)).sort()).toEqual([]);
    expect([...rank.keys()].filter((p) => !parts.has(p)).sort()).toEqual([]);
  });

  it('are built in the page from the bottom up', () => {
    const order = [...parts.keys()].map((p) => rank.get(p)!);

    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('use of the page itself only what is its own: no behaviour of the page', () => {
    // What the page is (its id, whether it can be edited, the answers about
    // its elems) and not what it does: that belongs to a part
    const own = new Set([
      'id',
      'groupId',
      'knownGroupId',
      'readOnly',
      'elemState',
    ]);
    const foreign: string[] = [];

    for (const [prop, deps] of declared) {
      for (const dep of deps.keys()) {
        if (!rank.has(dep) && !own.has(dep)) {
          foreign.push(`${prop} -> ${dep}`);
        }
      }
    }

    expect(foreign.sort()).toEqual([]);
  });

  it('depend only downwards', () => {
    const upward: string[] = [];

    for (const [prop, deps] of declared) {
      for (const dep of deps.keys()) {
        if (rank.has(dep) && rank.get(dep)! > rank.get(prop)!) {
          upward.push(`${prop} -> ${dep}`);
        }
      }
    }

    expect(upward.sort()).toEqual([]);
  });

  it('keep notes and arrows in the entities layer', () => {
    const source = parse('elems/elem.ts');
    const alias = source.statements.find(
      (s): s is ts.TypeAliasDeclaration =>
        ts.isTypeAliasDeclaration(s) && s.name.text === 'ElemPage',
    )!;

    const above = [...membersOf(alias.type)!.keys()].filter(
      (member) => (rank.get(member) ?? 0) > rank.get('notes')!,
    );

    expect(above).toEqual([]);
  });
});

describe('the views', () => {
  it('change what the document holds through the page, and never set the state of a note, arrow or region themselves', () => {
    // `x.react.collab...` is the document's data (the properties panels edit
    // it); anything else under `react` belongs to the model, which offers
    // methods for what a view may report (a size, a place in a list)
    const assignment =
      /\b(?:note|arrow|elem|region|page|props\.\w+)\.react\.(?!collab\b)[\w.]+\s*=[^=>]/;
    const found: string[] = [];

    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const file = path.join(dir, name);

        if (statSync(file).isDirectory()) {
          walk(file);
        } else if (name.endsWith('.vue')) {
          readFileSync(file, 'utf8')
            .split('\n')
            .forEach((line, index) => {
              if (assignment.test(line)) {
                found.push(`${path.relative(canvas, file)}:${index + 1}`);
              }
            });
        }
      }
    };

    walk(canvas);

    expect(found).toEqual([]);
  });
});
