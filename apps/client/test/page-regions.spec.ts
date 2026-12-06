import { describe, expect, it } from 'vitest';

import { createRealPage } from './support/real-page';

/** A page with a note that holds `children` notes in a container. */
function pageWithContainer(children = 2) {
  const real = createRealPage();
  const [parent] = real.addNotes(1);

  parent.react.collab.container.enabled = true;

  const kids = real.addNotes(children, parent);

  return { ...real, parent, kids };
}

describe('regions, on a real page', () => {
  it('has one region at the top, which is not the page itself', () => {
    const { page } = createRealPage();

    expect(page.root.type).toBe('page');
    expect(page.root.id).toBe(page.id);
    expect(page.regions.fromId(page.id)).toBe(page.root);
    expect(page.activeRegion.value).toBe(page.root);
  });

  it('puts the notes of a container in its region', () => {
    const { parent, kids, page } = pageWithContainer();

    expect(parent.react.notes.map((n) => n.id)).toEqual(kids.map((k) => k.id));
    expect(kids[0].react.region).toBe(parent);
    expect(page.root.react.notes.map((n) => n.id)).toEqual([parent.id]);
  });

  it('selecting in another region replaces the selection and moves the active region', () => {
    const { page, parent, kids } = pageWithContainer();

    page.selection.set(parent);
    expect(page.activeRegion.value).toBe(page.root);

    page.selection.add(kids[0]);

    expect(page.activeRegion.value).toBe(parent);
    expect(page.selection.noteIds).toEqual([kids[0].id]);
    expect(parent.react.selected).toBe(false);
  });

  it('select all takes the notes of the active region, and the arrows between them', () => {
    const { page, addConnectedNotes } = createRealPage();
    const { source, target, arrow } = addConnectedNotes();

    page.selection.selectAll();

    expect(page.selection.noteIds.sort()).toEqual(
      [source.id, target.id].sort(),
    );
    expect(page.selection.arrowIds).toEqual([arrow.id]);
  });

  it('moves the selection, and the arrows that leave its region, into a container', () => {
    const { page, parent, addConnectedNotes } = (() => {
      const real = pageWithContainer(0);

      return real;
    })();
    const { source, target, arrow } = addConnectedNotes();

    page.selection.set(source);
    page.selection.moveToRegion(parent);

    expect(source.react.region).toBe(parent);
    expect(target.react.region).toBe(page.root);
    expect(page.activeRegion.value).toBe(parent);
    expect(page.selection.noteIds).toEqual([source.id]);
    // The arrow crosses two regions now, so it stays where the page has it
    // only if it is moved with the note: it follows the moved note
    expect(arrow.react.region).toBe(parent);
    expect(parent.react.notes.map((n) => n.id)).toEqual([source.id]);
  });

  it('shifts the selected notes', () => {
    const { page, addNotes } = createRealPage();
    const [a, b] = addNotes(2);

    page.selection.set(a);
    page.selection.shift({ x: 10, y: -5 } as any);

    expect(a.react.collab.pos).toMatchObject({ x: 10, y: -5 });
    expect(b.react.collab.pos).toMatchObject({ x: 0, y: 0 });
  });
});

describe('cloning, on a real page', () => {
  it('copies the selected notes and selects the copies', async () => {
    const { page, addNotes } = createRealPage();
    const [a] = addNotes(1);

    a.react.collab.pos.x = 100;
    page.selection.set(a);

    await page.cloning.perform({ shiftNotes: true });

    expect(page.root.react.notes).toHaveLength(2);

    const copy = page.selection.notes[0];

    expect(copy.id).not.toBe(a.id);
    expect(page.selection.noteIds).toEqual([copy.id]);
    expect(copy.react.collab.pos.x).toBe(108);
    expect(a.react.collab.pos.x).toBe(100);
  });

  it('copies an arrow with the notes it joins', async () => {
    const { page, addConnectedNotes } = createRealPage();
    addConnectedNotes();

    page.selection.selectAll();
    await page.cloning.perform();

    expect(page.root.react.notes).toHaveLength(4);
    expect(Object.keys(page.collab.store.arrows)).toHaveLength(2);
  });

  it('does nothing on a read-only page', async () => {
    const { page, addNotes } = createRealPage({ role: 'viewer' });
    const [a] = addNotes(1);

    page.selection.set(a);
    await page.cloning.perform();

    expect(page.root.react.notes).toHaveLength(1);
  });
});

describe('moving the selection to a region, on a real page', () => {
  it('does not put a note into itself, nor into what it holds', () => {
    const { page, parent, kids } = pageWithContainer(1);

    for (const target of [parent, kids[0]]) {
      page.selection.set(parent);
      page.selection.moveToRegion(target);

      expect(page.root.react.notes.map((n) => n.id)).toEqual([parent.id]);
      expect(parent.react.notes.map((n) => n.id)).toEqual([kids[0].id]);
      expect(page.collab.store.notes[parent.id].regionId).toBe(page.id);
    }
  });

  it('still moves a note out of a container, and into another', () => {
    const { page, parent, kids, addNotes } = pageWithContainer(1);
    const [other] = addNotes(1);

    other.react.collab.container.enabled = true;

    page.selection.set(kids[0]);
    page.selection.moveToRegion(other);

    expect(parent.react.notes).toEqual([]);
    expect(other.react.notes.map((n) => n.id)).toEqual([kids[0].id]);

    page.selection.moveToRegion(page.root);

    expect(other.react.notes).toEqual([]);
    expect(page.root.react.notes.map((n) => n.id)).toContain(kids[0].id);
  });
});

describe('where a note is in its region, on a real page', () => {
  it('follows the list, however notes come and go, with no view to tell it', () => {
    const { page, addNotes } = createRealPage();
    const [a, b, c] = addNotes(3);
    const indexes = () => [a, b, c].map((n) => n.react.index);

    expect(indexes()).toEqual([0, 1, 2]);

    // Taken out of the middle, and put at the front
    page.selection.set(b);
    page.selection.moveToRegion(page.root);

    expect(page.root.react.notes.map((n) => n.id)).toEqual([b.id, a.id, c.id]);
    expect(indexes()).toEqual([1, 0, 2]);

    // Deleted: the ones after it come forward
    page.selection.set(a);
    page.deleting.perform();

    expect(b.react.index).toBe(0);
    expect(c.react.index).toBe(1);
  });

  it('is counted in the region the note is in', () => {
    const { page, parent, kids } = pageWithContainer(3);

    expect(kids.map((k) => k.react.index)).toEqual([0, 1, 2]);

    page.selection.set(kids[0]);
    page.selection.moveToRegion(page.root);

    expect(kids[0].react.index).toBeGreaterThanOrEqual(0);
    expect(kids.slice(1).map((k) => k.react.index)).toEqual([0, 1]);
    expect(parent.react.index).toBeGreaterThanOrEqual(0);
  });
});

describe("using a note's place, on a real page", () => {
  it('puts clones right after the notes they copy', async () => {
    const { page, addNotes } = createRealPage();
    const [a, b, c] = addNotes(3);

    page.selection.set(a, b);
    await page.cloning.perform();

    const ids = page.root.react.notes.map((n) => n.id);

    expect(ids.slice(0, 2)).toEqual([a.id, b.id]);
    expect(ids[4]).toBe(c.id);
    expect(page.selection.notes.map((n) => n.react.index)).toEqual([2, 3]);
  });

  it('selects a range of a container with Shift', () => {
    const { page, kids } = pageWithContainer(5);

    page.clickSelection.perform(kids[1], {} as PointerEvent);
    page.clickSelection.perform(kids[3], { shiftKey: true } as PointerEvent);

    expect(page.selection.notes.map((n) => n.id).sort()).toEqual(
      kids
        .slice(1, 4)
        .map((k) => k.id)
        .sort(),
    );
  });
});

describe('pasting into a container that is not drawn, on a real page', () => {
  it('puts the notes in it, at its corner, instead of failing', async () => {
    const { page, parent, kids } = pageWithContainer(1);
    const { encodeClipboard } = await import(
      '../src/features/canvas/elems/clipboard-codec'
    );

    page.selection.set(kids[0]);

    const text = encodeClipboard(page.serialization.serialize(page.selection));
    const errors: string[] = [];

    (page as any).clipboard.env.notifyError = (message: string) =>
      errors.push(message);

    page.selection.clear(parent);

    await page.clipboard.paste(text);

    expect(errors).toEqual([]);
    expect(parent.react.notes).toHaveLength(2);
  });
});
