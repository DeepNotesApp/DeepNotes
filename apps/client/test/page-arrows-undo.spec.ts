import { describe, expect, it } from 'vitest';

import { createRealPage } from './support/real-page';

describe('the arrows of a note, on a real page', () => {
  it('lists the arrows that leave and enter it, with no view involved', () => {
    const { addConnectedNotes } = createRealPage();
    const { source, target, arrow } = addConnectedNotes();

    expect(source.outgoingArrowIds).toEqual([arrow.id]);
    expect(source.incomingArrowIds).toEqual([]);
    expect(target.incomingArrowIds).toEqual([arrow.id]);
    expect(target.outgoingArrowIds).toEqual([]);
  });

  it('follows an arrow whose end is moved to another note', () => {
    const { page, addConnectedNotes, addNotes } = createRealPage();
    const { target, arrow } = addConnectedNotes();
    const [other] = addNotes(1);

    arrow.react.collab.target = other.id;

    expect(target.incomingArrowIds).toEqual([]);
    expect(other.incomingArrowIds).toEqual([arrow.id]);
    expect(page.collab.store.arrows[arrow.id].target).toBe(other.id);
  });

  it('forgets an arrow once it is deleted', () => {
    const { page, addConnectedNotes } = createRealPage();
    const { source, target, arrow } = addConnectedNotes();

    page.selection.set(arrow);
    page.deleting.perform();

    expect(source.outgoingArrowIds).toEqual([]);
    expect(target.incomingArrowIds).toEqual([]);
  });
});

describe('undo, on a real page', () => {
  it('brings back deleted notes and their arrow', () => {
    const { page, addConnectedNotes } = createRealPage();
    const { source, target, arrow } = addConnectedNotes();

    page.undoRedo.resetCapturing();

    page.selection.set(source);
    page.deleting.perform();

    expect(page.root.react.notes.map((n) => n.id)).toEqual([target.id]);
    expect(page.collab.store.arrows[arrow.id]).toBeUndefined();

    page.undoRedo.undo();

    expect(page.root.react.notes.map((n) => n.id).sort()).toEqual(
      [source.id, target.id].sort(),
    );
    expect(page.collab.store.arrows[arrow.id]).toBeDefined();
    expect(page.arrows.fromId(arrow.id)).not.toBeNull();
  });

  it('selects what was selected when the change was made', () => {
    const { page, addNotes } = createRealPage();
    const [a, b] = addNotes(2);

    page.undoRedo.resetCapturing();
    page.selection.set(a);
    page.deleting.perform();
    page.undoRedo.undo();

    const restored = page.notes.fromId(a.id)!;

    expect(restored).not.toBeNull();
    expect(page.selection.noteIds).toContain(a.id);
    expect(page.notes.fromId(b.id)).not.toBeNull();
  });
});

describe('undo and redo, on a real page: restoring the selection', () => {
  it('redoes what was undone, and leaves no history of its own', () => {
    const { page, addNotes } = createRealPage();
    const [holder, a, b] = addNotes(3);

    holder.react.collab.container.enabled = true;

    page.selection.set(a, b);
    page.undoRedo.resetCapturing();
    page.selection.moveToRegion(holder);

    const stacks = () => ({
      undo: page.undoRedo.undoManager?.undoStack.length,
      redo: page.undoRedo.undoManager?.redoStack.length,
    });
    const before = stacks();

    page.undoRedo.undo();

    // Selecting the notes again (which brings them to the front) is not a
    // step: only the one undone can be redone
    expect(stacks()).toEqual({ undo: before.undo - 1, redo: 1 });
    expect(holder.react.notes).toEqual([]);

    page.undoRedo.redo();

    expect(stacks()).toEqual({ undo: before.undo, redo: 0 });
    expect(holder.react.notes.map((n) => n.id).sort()).toEqual(
      [a.id, b.id].sort(),
    );
  });
});
