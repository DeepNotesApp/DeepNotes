/**
 * Scenarios on a real page, recorded step by step as plain data. They use only
 * what the page offers to every caller (selection, deleting, cloning, undo...),
 * so the same file runs on any version of the canvas, and what it records can
 * be compared between versions (`page-scenarios.spec.ts`).
 *
 * Ids are random: the record names notes and arrows by where they are in the
 * page (their order in a walk through the tree), never by id.
 */
import { Vec2 } from '@stdlib/misc';

import type { PageNote } from '../../src/features/canvas/notes/note';
import { encodeClipboard } from '../../src/features/canvas/elems/clipboard-codec';
import { createRealPage } from './real-page';

export type Real = ReturnType<typeof createRealPage>;
export type Step = { step: string; state: unknown };

function snapshot(page: Real['page']) {
  const labels = new Map<string, string>();

  const walk = (region: any, path: string): any => {
    const notes = region.react.notes.map((note: any, index: number) => {
      const label = `${path}${index}`;
      labels.set(note.id, label);

      return { label, note };
    });

    return notes.map(({ label, note }: any) => ({
      label,
      pos: { ...note.react.collab.pos },
      children: walk(note, `${label}.`),
    }));
  };

  const tree = walk(page.root, 'n');

  const arrows: Record<string, unknown>[] = [];
  const arrowLabels = new Map<string, string>();

  const label = (id: any) =>
    typeof id === 'string' ? labels.get(id) ?? 'unplaced' : id;

  for (const arrow of Object.values(page.arrows.react?.map ?? {}) as any[]) {
    void arrow;
  }

  for (const [id, arrow] of Object.entries(page.collab.store.arrows)) {
    arrowLabels.set(id, `a${arrowLabels.size}`);
    arrows.push({
      source: label(arrow.source),
      target: label(arrow.target),
      sourceAnchor: arrow.sourceAnchor,
      targetAnchor: arrow.targetAnchor,
    });
  }
  arrows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

  return {
    tree,
    arrows,
    noteCount: Object.keys(page.collab.store.notes).length,
    selectedNotes: page.selection.notes.map((n) => labels.get(n.id)).sort(),
    selectedArrows: page.selection.arrows.length,
    active: labels.get((page.activeElem as any).react?.id) ?? null,
    activeRegion: page.activeRegion.id
      ? labels.get(page.activeRegion.id) ?? 'unplaced'
      : null,
    canUndo: page.undoRedo.canUndo,
    canRedo: page.undoRedo.canRedo,
  };
}

export function recorder(r: Real) {
  const steps: Step[] = [];

  return {
    steps,
    record(step: string) {
      steps.push({ step, state: JSON.parse(JSON.stringify(snapshot(r.page))) });
    },
  };
}

/** Runs one scenario, whatever it throws recorded as a step. */
export async function attempt(
  rec: ReturnType<typeof recorder>,
  name: string,
  fn: () => unknown,
) {
  try {
    await fn();
    rec.record(name);
  } catch (error) {
    rec.record(`${name} (threw: ${(error as Error).message})`);
  }
}

/** A note whose container is on, so it can hold notes. */
export function holderOf(note: PageNote, spatial = true) {
  note.react.collab.container.enabled = true;
  note.react.collab.container.spatial = spatial;

  return note;
}

export function place(r: Real, notes: { x: number; y: number }[]) {
  const created = r.addNotes(notes.length);

  created.forEach((note, i) => {
    note.react.collab.pos.x = notes[i].x;
    note.react.collab.pos.y = notes[i].y;
  });

  return created;
}

export const scenarios: Record<string, () => Promise<Step[]>> = {
  async 'select, clone, delete, undo and redo'() {
    const r = createRealPage();
    const rec = recorder(r);
    const [a, b, c] = place(r, [
      { x: 0, y: 0 },
      { x: 100, y: 50 },
      { x: 300, y: 10 },
    ]);
    rec.record('three notes');

    r.page.undoRedo.resetCapturing();
    r.page.selection.set(a, b);
    rec.record('select a, b');

    await attempt(rec, 'clone', () => r.page.cloning.perform());
    r.page.undoRedo.resetCapturing();

    r.page.selection.set(c);
    await attempt(rec, 'delete c', () => r.page.deleting.perform());
    r.page.undoRedo.undo();
    rec.record('undo delete');
    r.page.undoRedo.undo();
    rec.record('undo clone');
    r.page.undoRedo.redo();
    rec.record('redo clone');

    r.page.selection.selectAll();
    rec.record('select all');
    await attempt(rec, 'delete all', () => r.page.deleting.perform());
    await attempt(rec, 'delete with nothing selected', () =>
      r.page.deleting.perform(),
    );
    return rec.steps;
  },

  async 'arrows: connect, clone with arrow, delete a note'() {
    const r = createRealPage();
    const rec = recorder(r);
    const { source, target, arrow } = r.addConnectedNotes();
    rec.record('two notes and an arrow');

    r.page.undoRedo.resetCapturing();
    r.page.selection.set(source, target);
    await attempt(rec, 'clone both', () => r.page.cloning.perform());
    rec.record('after clone');

    r.page.selection.set(arrow);
    await attempt(rec, 'delete the arrow', () => r.page.deleting.perform());
    r.page.undoRedo.undo();
    rec.record('undo');

    r.page.selection.set(target);
    await attempt(rec, 'delete a target', () => r.page.deleting.perform());
    return rec.steps;
  },

  async alignment() {
    const r = createRealPage();
    const rec = recorder(r);
    const notes = place(r, [
      { x: 10, y: 5 },
      { x: 60, y: 90 },
      { x: 130, y: 40 },
    ]);
    const sizes = [
      [40, 30],
      [90, 70],
      [20, 120],
    ];
    notes.forEach((note, i) => {
      note.react.size = new Vec2(sizes[i][0], sizes[i][1]);
    });
    r.page.selection.set(...notes);

    for (const name of [
      'alignLeft',
      'alignRight',
      'alignTop',
      'alignBottom',
      'alignCenterHorizontal',
      'alignCenterVertical',
    ] as const) {
      await attempt(rec, name, () => r.page.aligning[name]());
    }
    return rec.steps;
  },

  async 'regions: nesting and moving between regions'() {
    const r = createRealPage();
    const rec = recorder(r);
    const [a, b, c] = place(r, [
      { x: 0, y: 0 },
      { x: 50, y: 50 },
      { x: 100, y: 100 },
    ]);
    holderOf(a);
    holderOf(b);

    r.page.selection.set(b);
    await attempt(rec, 'move b into a', () => r.page.selection.moveToRegion(a));
    r.page.selection.set(c);
    await attempt(rec, 'move c into a after b', () =>
      r.page.selection.moveToRegion(a, b.id),
    );
    await attempt(rec, 'move a into itself', () => {
      r.page.selection.set(a);
      r.page.selection.moveToRegion(a);
    });
    await attempt(rec, 'move a into its child', () => {
      r.page.selection.set(a);
      r.page.selection.moveToRegion(b);
    });
    await attempt(rec, 'move back to the page', () => {
      r.page.selection.set(b);
      r.page.selection.moveToRegion(r.page.root);
    });
    await attempt(rec, 'select all inside a', () => {
      r.page.activeRegion.set(a);
      r.page.selection.selectAll();
    });
    await attempt(rec, 'clone inside a', () => {
      return r.page.cloning.perform();
    });
    await attempt(rec, 'delete a with its children', () => {
      r.page.selection.set(a);
      return r.page.deleting.perform();
    });
    r.page.undoRedo.undo();
    rec.record('undo');
    return rec.steps;
  },

  async 'selection: add, remove, shift, activate'() {
    const r = createRealPage();
    const rec = recorder(r);
    const [a, b, c] = place(r, [
      { x: 0, y: 0 },
      { x: 50, y: 50 },
      { x: 100, y: 100 },
    ]);

    r.page.selection.add(a, b);
    rec.record('add a, b');
    r.page.selection.add(b, c);
    rec.record('add b, c again');
    r.page.selection.remove(a);
    rec.record('remove a');
    r.page.selection.remove(a);
    rec.record('remove a again');
    r.page.selection.activate(c);
    rec.record('activate c');
    await attempt(rec, 'shift', () => r.page.selection.shift(new Vec2(7, -3)));
    r.page.selection.clear();
    rec.record('clear');
    r.page.selection.activate(null);
    rec.record('activate null');
    return rec.steps;
  },

  async 'clicking: plain, Ctrl and Shift'() {
    const r = createRealPage();
    const rec = recorder(r);
    const [holder, a, b, c, d] = place(r, [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
      { x: 30, y: 0 },
      { x: 40, y: 0 },
    ]);
    holderOf(holder, false);
    r.page.selection.set(a, b, c, d);
    r.page.selection.moveToRegion(holder);
    r.page.selection.clear();

    const [n0, n1, n2, n3] = holder.react.notes;
    const click = (elem: any, init: object = {}) =>
      r.page.clickSelection.perform(elem, { ...init } as PointerEvent);

    click(n0);
    rec.record('click n0');
    click(n2, { ctrlKey: true });
    rec.record('ctrl-click n2');
    click(n2, { ctrlKey: true });
    rec.record('ctrl-click n2 again');
    click(n1);
    rec.record('click n1 clears the rest');
    click(n3, { shiftKey: true });
    rec.record('shift-click n3 selects n1..n3');
    click(n1, { shiftKey: true });
    rec.record('shift-click the active one');
    click(holder);
    rec.record('click the holder (another region)');
    return rec.steps;
  },

  async pasting() {
    const r = createRealPage();
    const rec = recorder(r);
    const errors: string[] = [];
    (r.app.env as any).notifyError = (message: string) => errors.push(message);

    const { source, target } = r.addConnectedNotes();
    r.page.selection.set(source, target);
    const text = encodeClipboard(
      r.page.serialization.serialize(r.page.selection),
    );
    r.page.selection.clear();

    await attempt(rec, 'paste a copied pair', () =>
      r.page.clipboard.paste(text),
    );
    await attempt(rec, 'paste on top of the selection', () =>
      r.page.clipboard.paste(text),
    );
    await attempt(rec, 'paste garbage', () =>
      r.page.clipboard.paste('this is not a clipboard'),
    );
    rec.steps.push({ step: 'errors shown', state: errors });
    r.page.undoRedo.undo();
    rec.record('undo the last paste');

    const ro = createRealPage({ role: 'reader' });
    await attempt(rec, 'paste on a read-only page', () =>
      ro.page.clipboard.paste(text),
    );
    rec.steps.push({
      step: 'read-only notes',
      state: Object.keys(ro.page.collab.store.notes).length,
    });
    return rec.steps;
  },

  async 'a read-only page refuses changes'() {
    const r = createRealPage({ role: 'reader' });
    const rec = recorder(r);
    rec.record('readOnly=' + r.page.readOnly);
    const [a] = place(r, [{ x: 0, y: 0 }]);
    r.page.selection.set(a);
    await attempt(rec, 'clone', () => r.page.cloning.perform());
    await attempt(rec, 'delete', () => r.page.deleting.perform());
    await attempt(rec, 'align', () => r.page.aligning.alignLeft());
    await attempt(rec, 'create a note', () =>
      r.page.creation.create({ region: r.page.root, worldPos: new Vec2(5, 5) }),
    );
    return rec.steps;
  },

  async creation() {
    const r = createRealPage();
    const rec = recorder(r);
    await attempt(rec, 'create at 10,20', () =>
      r.page.creation.create({
        region: r.page.root,
        worldPos: new Vec2(10, 20),
        edit: false,
      }),
    );
    const [a] = place(r, [{ x: 0, y: 0 }]);
    await attempt(rec, 'create in a note', () =>
      r.page.creation.create({
        region: a,
        worldPos: new Vec2(1, 2),
        edit: false,
      }),
    );
    r.page.undoRedo.undo();
    rec.record('undo');
    return rec.steps;
  },

  async 'serialization round trip'() {
    const r = createRealPage();
    const rec = recorder(r);
    const { source } = r.addConnectedNotes();
    const [inner] = r.addNotes(1, source);
    void inner;
    r.page.selection.selectAll();
    const data = JSON.parse(
      JSON.stringify(r.page.serialization.serialize(r.page.selection)),
    );
    // (Times are of the moment, not of the behaviour)
    const strip = (value: any): any => {
      if (Array.isArray(value)) return value.map(strip);
      if (value && typeof value === 'object')
        return Object.fromEntries(
          Object.entries(value)
            .filter(([k]) => !['createdAt', 'editedAt', 'movedAt'].includes(k))
            .map(([k, v]) => [k, strip(v)]),
        );
      return value;
    };
    rec.steps.push({ step: 'serialized', state: strip(data) });

    const again = createRealPage();
    const rec2 = recorder(again);
    again.page.serialization.deserialize(data, again.page.root);
    rec2.record('deserialized');
    rec.steps.push(...rec2.steps);
    await attempt(rec2, 'garbage', () =>
      again.page.serialization.deserialize(
        { root: { noteIdxs: [3] }, notes: [] } as any,
        again.page.root,
      ),
    );
    rec.steps.push(rec2.steps.at(-1)!);
    return rec.steps;
  },
};
