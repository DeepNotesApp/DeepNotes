import { Vec2 } from '@stdlib/misc';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { createRealPage } from './support/real-page';

afterEach(() => {
  vi.useRealTimers();
});

/** A stand-in for a note's text editor, which records what it is told. */
function fakeEditor() {
  return {
    setEditable: vi.fn(),
    commands: { focus: vi.fn(), blur: vi.fn() },
  };
}

/**
 * A new page whose timers only run when the test says so, with a note that has
 * not loaded yet, as one just made.
 */
function setup() {
  vi.useFakeTimers({ toFake: ['setTimeout'] });

  const { page, addNotes } = createRealPage();
  const [note] = addNotes(1);
  const editor = fakeEditor();

  const section = note.react.topSection as 'head' | 'body';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a stand-in
  note.react[section].editor = editor as any;

  return { page, note, editor };
}

describe('creating a note', () => {
  it('focuses it without waiting for any timer', async () => {
    const { page, note, editor } = setup();

    expect(note.react.loaded).toBe(false);

    expect(note.react.hidden).toBe(true);

    const started = page.editing.start(note);

    // Shown before it is drawn: what is hidden cannot be focused
    expect(note.react.hidden).toBe(false);

    await nextTick();
    await nextTick();

    // iOS only opens the keyboard for a focus made within the tap
    expect(editor.setEditable).toHaveBeenCalledWith(true);
    expect(editor.commands.focus).toHaveBeenCalledTimes(1);

    // And once more when it has loaded
    await vi.advanceTimersByTimeAsync(10);
    await started;

    expect(editor.commands.focus).toHaveBeenCalledTimes(2);
  });

  it('leaves it alone if editing stopped while it loaded', async () => {
    const { page, note, editor } = setup();

    const started = page.editing.start(note);

    await nextTick();
    await nextTick();

    page.editing.stop();
    editor.setEditable.mockClear();

    await vi.advanceTimersByTimeAsync(10);
    await started;

    expect(editor.setEditable).not.toHaveBeenCalled();
    expect(editor.commands.focus).toHaveBeenCalledTimes(1);
  });

  it('starts editing at once, with the note already in place', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });

    const { page } = createRealPage();
    const positions: string[] = [];

    vi.spyOn(page.editing, 'start').mockImplementation(async (elem) => {
      const { x, y } = (elem.react.collab as { pos: Vec2 }).pos;

      positions.push(`${x},${y}`);
    });

    const created = page.creation.create({
      region: page.root,
      worldPos: new Vec2(10, 20),
    });

    // Not even a tick later
    expect(positions).toEqual(['10,20']);

    await vi.advanceTimersByTimeAsync(10);
    await created;
  });
});
