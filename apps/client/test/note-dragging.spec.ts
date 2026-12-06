import { Vec2 } from '@stdlib/misc';
import { describe, expect, it, vi } from 'vitest';

import type { PageNote } from '../src/features/canvas/notes/note';
import type { DraggingPage } from '../src/features/canvas/notes/dragging';
import { NoteDragging } from '../src/features/canvas/notes/dragging';

const pointer = vi.hoisted(() => ({
  options: undefined as any,
  cancel: undefined as undefined | (() => void),
  listen: undefined as undefined | ((...args: any[]) => () => void),
}));

vi.mock('@stdlib/misc', async (original) => ({
  ...(await original<object>()),
  listenPointerEvents: (...args: unknown[]) => pointer.listen!(...args),
}));

/**
 * `NoteDragging` against the handful of members it declares (`DraggingPage`):
 * no page, no Yjs, no DOM. The pointer is simulated by calling what the
 * dragging hands to `listenPointerEvents`.
 */
function setup(
  options: {
    readOnly?: boolean;
    regionType?: 'page' | 'note';
    activeNote?: { movable: boolean };
    selected?: PageNote[];
  } = {},
) {
  const selected = options.selected ?? [];
  const listened = vi.fn();

  pointer.cancel = vi.fn();
  pointer.listen = (_down: unknown, opts: unknown) => {
    pointer.options = opts;
    listened();

    return pointer.cancel!;
  };

  const store = { notes: {} as Record<string, { movedAt?: number }> };

  const container = { spatial: true };
  const oldRegion = {
    id: options.regionType === 'note' ? 'region-1' : 'page-1',
    type: options.regionType ?? 'page',
    react: { collab: { container } },
    getContainerWorldRect: () => ({ topLeft: new Vec2(100, 50) }),
  };

  const page = {
    id: 'page-1',
    readOnly: options.readOnly ?? false,
    activeElem: {
      value:
        options.activeNote == null
          ? undefined
          : { type: 'note', react: { collab: options.activeNote } },
    },
    activeRegion: { value: oldRegion },
    cloning: { perform: vi.fn(async () => undefined) },
    collab: { doc: { transact: (fn: () => void) => fn() }, store },
    panning: { start: vi.fn() },
    pos: {
      eventToClient: (event: PointerEvent) =>
        new Vec2(event.clientX, event.clientY),
      clientToWorld: (pos: Vec2) => pos,
    },
    regions: { root: { id: 'page-1', type: 'page' } },
    selection: {
      notes: selected,
      add: vi.fn(),
      remove: vi.fn(),
      moveToRegion: vi.fn(),
    },
    // The camera is zoomed to 2: a screen distance is half in the world
    sizes: {
      screenToWorld2D: (size: Vec2) => new Vec2(size.x / 2, size.y / 2),
    },
  } as unknown as DraggingPage;

  return { page, dragging: new NoteDragging({ page }), store, listened };
}

/** A note that holds `children`, its container's top left at (100, 50). */
function noteHolder(children: { id: string }[]) {
  return {
    id: 'holder',
    getContainerWorldRect: () => ({ topLeft: new Vec2(100, 50) }),
    react: { notes: children },
  } as unknown as PageNote;
}

function note(id: string, x: number, y: number, movable = true) {
  return {
    id,
    react: {
      collab: { pos: { x, y }, movable, anchor: { x: 0, y: 0 } },
      dragging: true,
      loaded: true,
    },
    getWorldRect: () => undefined,
    scrollIntoView: vi.fn(),
  } as unknown as PageNote;
}

const event = (x: number, y: number, init: Partial<PointerEvent> = {}) =>
  ({ clientX: x, clientY: y, pointerType: 'mouse', ...init }) as PointerEvent;

describe('note dragging', () => {
  it('does nothing on a read-only page', () => {
    const { dragging, listened } = setup({ readOnly: true });

    dragging.start({ note: note('a', 0, 0), event: event(0, 0) });

    expect(listened).not.toHaveBeenCalled();
  });

  it('does not drag an unmovable active note; a touch pans the page instead', () => {
    const touch = setup({ activeNote: { movable: false } });

    touch.dragging.start({
      note: note('a', 0, 0),
      event: event(0, 0, { pointerType: 'touch' }),
    });

    expect(touch.page.panning.start).toHaveBeenCalledTimes(1);
    expect(touch.listened).not.toHaveBeenCalled();

    const mouse = setup({ activeNote: { movable: false } });

    mouse.dragging.start({ note: note('a', 0, 0), event: event(0, 0) });

    expect(mouse.page.panning.start).not.toHaveBeenCalled();
    expect(mouse.listened).not.toHaveBeenCalled();
  });

  it('moves the selected notes by the pointer distance in the world', async () => {
    const a = note('a', 10, 20);
    const b = note('b', -5, 0);
    const { dragging, page } = setup({ selected: [a, b] });

    dragging.start({ note: a, event: event(100, 100) });
    await pointer.options.dragStart();

    expect(dragging.active).toBe(true);
    expect(dragging.noteIds).toEqual({ a: true, b: true });

    pointer.options.dragUpdate(event(140, 120));

    expect(a.react.collab.pos).toEqual({ x: 30, y: 30 });
    expect(b.react.collab.pos).toEqual({ x: 15, y: 10 });
    expect(page.selection.remove).not.toHaveBeenCalled();
  });

  it('shift locks the move to the axis the pointer went furthest along', async () => {
    const a = note('a', 0, 0);
    const { dragging } = setup({ selected: [a] });

    dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();

    pointer.options.dragUpdate(event(10, 40, { shiftKey: true }));

    expect(a.react.collab.pos).toEqual({ x: 0, y: 20 });
  });

  it('ignores the pointer until the drag has started, and after it ends', async () => {
    const a = note('a', 0, 0);
    const { dragging } = setup({ selected: [a] });

    dragging.start({ note: a, event: event(0, 0) });
    pointer.options.dragUpdate(event(50, 50));

    expect(a.react.collab.pos).toEqual({ x: 0, y: 0 });

    await pointer.options.dragStart();
    pointer.options.dragEnd();

    expect(dragging.active).toBe(false);
    expect(dragging.noteIds).toEqual({});

    pointer.options.dragUpdate(event(50, 50));

    expect(a.react.collab.pos).toEqual({ x: 0, y: 0 });
  });

  it('leaves a selected note that is not being dragged out of the selection', async () => {
    const a = note('a', 0, 0);
    const b = note('b', 0, 0);

    b.react.dragging = false;

    const { dragging, page } = setup({ selected: [a, b] });

    dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();

    expect(page.selection.remove).toHaveBeenCalledWith(b);
  });

  it('ctrl clones the selection first', async () => {
    const a = note('a', 0, 0);
    const { dragging, page } = setup({ selected: [a] });

    dragging.start({ note: a, event: event(0, 0, { ctrlKey: true }) });
    await pointer.options.dragStart(event(0, 0, { ctrlKey: true }));

    expect(page.selection.add).toHaveBeenCalledWith(a);
    expect(page.cloning.perform).toHaveBeenCalledWith({ shiftNotes: false });
  });

  it('stamps when the notes were moved only if they changed region', async () => {
    const a = note('a', 0, 0);
    const same = setup({ selected: [a] });

    same.store.notes.a = {};
    same.dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();
    pointer.options.dragEnd();

    expect(same.store.notes.a.movedAt).toBeUndefined();

    const moved = setup({ selected: [a] });
    const parent = noteHolder([]);

    moved.store.notes.a = {};
    moved.dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();
    await moved.dragging.drop(parent);

    expect(moved.store.notes.a.movedAt).toEqual(expect.any(Number));
  });

  it('dropping into a note keeps the notes where they are on screen and puts them in it', async () => {
    const a = note('a', 150, 70);
    const { dragging, page } = setup({ selected: [a] });
    const existing = [{ id: 'x' }, { id: 'y' }];
    const parent = noteHolder(existing);

    dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();
    await dragging.drop(parent, 1);

    expect(a.react.collab.pos).toEqual({ x: 50, y: 20 });
    expect(page.selection.moveToRegion).toHaveBeenCalledWith(parent, 'x');
    expect(dragging.active).toBe(false);
    expect(a.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('dropping with no index puts the notes last', async () => {
    const a = note('a', 0, 0);
    const { dragging, page } = setup({ selected: [a] });
    const parent = noteHolder([{ id: 'x' }, { id: 'y' }]);

    dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();
    await dragging.drop(parent);

    expect(page.selection.moveToRegion).toHaveBeenCalledWith(parent, 'y');
  });

  it('ends the drag even if a collaborator deleted the note meanwhile', async () => {
    const a = note('a', 0, 0);
    const { dragging, store } = setup({ selected: [a] });

    dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();

    expect(store.notes.a).toBeUndefined();

    expect(() => pointer.options.dragEnd()).not.toThrow();
    expect(dragging.active).toBe(false);
  });

  it('dragging out of a spatial note puts the notes on the page where they were', async () => {
    const a = note('a', 1, 2);
    const { dragging, page } = setup({ selected: [a], regionType: 'note' });

    dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();

    expect(page.selection.moveToRegion).toHaveBeenCalledWith(page.regions.root);
    expect(a.react.collab.pos).toEqual({ x: 101, y: 52 });
  });

  it('cancelling stops listening and ends the drag', async () => {
    const a = note('a', 0, 0);
    const { dragging } = setup({ selected: [a] });

    dragging.start({ note: a, event: event(0, 0) });
    await pointer.options.dragStart();
    dragging.cancel();

    expect(pointer.cancel).toHaveBeenCalledTimes(1);
    expect(dragging.active).toBe(false);
  });
});
