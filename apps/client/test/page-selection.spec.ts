import { describe, expect, it } from 'vitest';

import { createRealPage } from './support/real-page';

describe('selection, on a real page', () => {
  it('selects what is added; the last one added is the active one', () => {
    const { page, addNotes } = createRealPage();
    const [a, b] = addNotes(2);

    expect(a.react.selected).toBe(false);

    page.selection.add(a);
    page.selection.add(b);

    expect(a.react.selected).toBe(true);
    expect(b.react.selected).toBe(true);
    expect(page.selection.noteIds).toEqual([a.id, b.id]);
    expect(page.activeElem.value).toBe(b);
    expect(a.react.active).toBe(false);
    expect(b.react.active).toBe(true);
  });

  it('set replaces the selection', () => {
    const { page, addNotes } = createRealPage();
    const [a, b, c] = addNotes(3);

    page.selection.set(a, b);
    page.selection.set(c);

    expect(page.selection.noteIds).toEqual([c.id]);
    expect(a.react.selected).toBe(false);
    expect(b.react.selected).toBe(false);
    expect(c.react.active).toBe(true);
    expect(a.react.active).toBe(false);
  });

  it('removing the active note hands the active role to the last one selected', () => {
    const { page, addNotes } = createRealPage();
    const [a, b] = addNotes(2);

    page.selection.add(a, b);
    page.selection.remove(b);

    expect(b.react.selected).toBe(false);
    expect(b.react.active).toBe(false);
    expect(page.activeElem.value).toBe(a);
    expect(a.react.active).toBe(true);
  });

  it('clear leaves nothing selected or active', () => {
    const { page, addNotes } = createRealPage();
    const [a, b] = addNotes(2);

    page.selection.add(a, b);
    page.selection.clear();

    expect(page.selection.noteIds).toEqual([]);
    expect(page.activeElem.value).toBeNull();
    expect(a.react.selected).toBe(false);
    expect(b.react.active).toBe(false);
  });

  it('keeps a note selected when the active role moves to another selected one', () => {
    const { page, addNotes } = createRealPage();
    const [a, b] = addNotes(2);

    page.selection.add(a, b);
    page.selection.activate(a);

    expect(a.react.active).toBe(true);
    expect(b.react.active).toBe(false);
    expect(b.react.selected).toBe(true);
  });

  it('activating a note that is not selected selects it', () => {
    const { page, addNotes } = createRealPage();
    const [a] = addNotes(1);

    page.selection.activate(a);

    expect(a.react.selected).toBe(true);
    expect(page.selection.noteIds).toEqual([a.id]);
  });

  it('selects arrows apart from notes', () => {
    const { page, addConnectedNotes } = createRealPage();
    const { source, arrow } = addConnectedNotes();

    page.selection.add(source, arrow);

    expect(page.selection.noteIds).toEqual([source.id]);
    expect(page.selection.arrowIds).toEqual([arrow.id]);
    expect(arrow.react.selected).toBe(true);
  });
});

describe('deleting, on a real page', () => {
  it('deletes the selected notes and clears the selection', () => {
    const { page, addNotes } = createRealPage();
    const [a, b, c] = addNotes(3);

    page.selection.set(a, c);
    page.deleting.perform();

    expect(page.root.react.notes.map((n) => n.id)).toEqual([b.id]);
    expect(page.collab.store.notes[a.id]).toBeUndefined();
    expect(page.selection.noteIds).toEqual([]);
    expect(page.activeElem.value).toBeNull();
  });

  it('deletes the arrows of a deleted note, and only those', () => {
    const { page, addConnectedNotes } = createRealPage();
    const first = addConnectedNotes();
    const second = addConnectedNotes();

    page.selection.set(first.source);
    page.deleting.perform();

    expect(page.collab.store.arrows[first.arrow.id]).toBeUndefined();
    expect(page.collab.store.arrows[second.arrow.id]).toBeDefined();
    expect(page.root.react.notes.map((n) => n.id).sort()).toEqual(
      [first.target.id, second.source.id, second.target.id].sort(),
    );
  });

  it('deleting an arrow leaves its notes', () => {
    const { page, addConnectedNotes } = createRealPage();
    const { source, target, arrow } = addConnectedNotes();

    page.selection.set(arrow);
    page.deleting.perform();

    expect(page.collab.store.arrows[arrow.id]).toBeUndefined();
    expect(page.root.react.notes.map((n) => n.id)).toEqual([
      source.id,
      target.id,
    ]);
  });

  it('does nothing on a read-only page', () => {
    const { page, addNotes } = createRealPage({ role: 'viewer' });
    const [a] = addNotes(1);

    expect(page.readOnly).toBe(true);

    page.selection.set(a);
    page.deleting.perform();

    expect(page.collab.store.notes[a.id]).toBeDefined();
  });
});
