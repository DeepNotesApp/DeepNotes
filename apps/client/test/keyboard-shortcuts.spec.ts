import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@vueuse/core', () => ({ useEventListener: vi.fn() }));
vi.mock('src/shared/utils/logger', () => ({
  mainLogger: { info: vi.fn(), sub: () => ({ info: vi.fn() }) },
}));
vi.mock('src/shared/utils/platform', () => ({ isApple: () => false }));
vi.mock('src/shared/ui/dialog', () => ({
  openDialog: vi.fn(),
  promptDialog: vi.fn(async () => ''),
}));
vi.mock('src/features/toolbar/InsertImageDialog.vue', () => ({ default: {} }));
vi.mock('src/features/toolbar/InsertLinkDialog.vue', () => ({ default: {} }));
vi.mock('src/features/toolbar/TakeScreenshotDialog.vue', () => ({
  default: {},
}));
vi.mock('src/features/text-editor/utils', () => ({ unsetNode: vi.fn() }));

import { handleKeyDown } from '../src/features/toolbar/use-keyboard-shortcuts';

function setup(
  options: {
    editing?: boolean;
    findActive?: boolean;
    activeElem?: object;
  } = {},
) {
  const page = {
    editing: {
      active: options.editing ?? false,
      stop: vi.fn(),
      format: vi.fn(),
      toggleMark: vi.fn(),
      toggleNode: vi.fn(),
      start: vi.fn(async () => undefined),
      editor: undefined,
    },
    findAndReplace: {
      active: options.findActive ?? false,
      close: vi.fn(),
      toggleMode: vi.fn(),
      findNext: vi.fn(async () => undefined),
      findPrev: vi.fn(async () => undefined),
    },
    activeElem: { value: options.activeElem },
    undoRedo: { undo: vi.fn(), redo: vi.fn() },
    deleting: { perform: vi.fn() },
    selection: { selectAll: vi.fn(), shift: vi.fn() },
    cloning: { perform: vi.fn(async () => undefined) },
    clipboard: { cut: vi.fn(), copy: vi.fn(), paste: vi.fn() },
    camera: { zoom: 2 },
  };
  const pages = {
    react: { page },
    goBackward: vi.fn(async () => undefined),
    env: { tiptap: () => ({}) },
  };

  /** A key press; `target` says what has the focus. */
  const press = (
    code: string,
    held: string[] = [],
    target: { nodeName?: string; isContentEditable?: boolean } = {},
  ) =>
    handleKeyDown(
      {
        code,
        target: { nodeName: 'DIV', isContentEditable: false, ...target },
        getModifierState: (mod: string) => held.includes(mod),
      } as unknown as KeyboardEvent,
      pages as any,
    );

  return { page, pages, press };
}

const inText = { isContentEditable: true, nodeName: 'DIV' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('the keyboard, with nothing being typed', () => {
  it('acts on the selection', async () => {
    const { page, press } = setup();

    expect(await press('KeyZ', ['Control'])).toBe(true);
    expect(await press('KeyY', ['Control'])).toBe(true);
    expect(await press('KeyA', ['Control'])).toBe(true);
    expect(await press('Delete')).toBe(true);
    expect(await press('KeyD', ['Control'])).toBe(true);

    expect(page.undoRedo.undo).toHaveBeenCalledOnce();
    expect(page.undoRedo.redo).toHaveBeenCalledOnce();
    expect(page.selection.selectAll).toHaveBeenCalledOnce();
    expect(page.deleting.perform).toHaveBeenCalledOnce();
    expect(page.cloning.perform).toHaveBeenCalledOnce();
  });

  it('nudges the selection a pixel of the screen, whatever the zoom', async () => {
    const { page, press } = setup();

    await press('ArrowLeft');
    await press('ArrowDown');

    expect(page.selection.shift).toHaveBeenNthCalledWith(1, { x: -0.5, y: 0 });
    expect(page.selection.shift).toHaveBeenNthCalledWith(2, { x: 0, y: 0.5 });
  });

  it('ignores a key with other modifiers than the shortcut has', async () => {
    const { page, press } = setup();

    expect(await press('KeyZ', ['Control', 'Shift'])).toBe(false);
    expect(await press('KeyZ')).toBe(false);
    expect(page.undoRedo.undo).not.toHaveBeenCalled();
  });

  it('goes back a page with Backspace and nothing selected; else edits the selected', async () => {
    const empty = setup();

    expect(await empty.press('Backspace')).toBe(true);
    expect(empty.pages.goBackward).toHaveBeenCalledOnce();

    const selected = setup({ activeElem: { id: 'n' } });

    expect(await selected.press('Backspace')).toBe(true);
    expect(selected.pages.goBackward).not.toHaveBeenCalled();
    expect(selected.page.editing.start).toHaveBeenCalledWith({ id: 'n' });
  });

  it('applies the formatting that the toolbar advertises to the selection', async () => {
    const { page, press } = setup();

    await press('KeyB', ['Control']);
    await press('KeyT', ['Alt', 'Shift']);

    expect(page.editing.toggleMark).toHaveBeenCalledWith('bold');
    expect(page.editing.format).toHaveBeenCalledOnce();
  });
});

describe('the keyboard, while typing in a field', () => {
  it('leaves the canvas shortcuts alone', async () => {
    const { page, press } = setup();

    expect(await press('KeyZ', ['Control'], { nodeName: 'INPUT' })).toBe(false);
    expect(await press('Delete', [], { nodeName: 'TEXTAREA' })).toBe(false);
    expect(page.undoRedo.undo).not.toHaveBeenCalled();
    expect(page.deleting.perform).not.toHaveBeenCalled();
  });
});

describe('the keyboard, with the cursor in the text of a note', () => {
  it('stops editing with Escape', async () => {
    const { page, press } = setup({ editing: true });

    expect(await press('Escape', [], inText)).toBe(true);
    expect(page.editing.stop).toHaveBeenCalledOnce();
  });

  it('removes a heading with Alt+0, and sets one with Alt+1', async () => {
    const { page, press } = setup({ editing: true });

    expect(await press('Digit0', ['Alt'], inText)).toBe(true);
    expect(await press('Digit1', ['Alt'], inText)).toBe(true);
    expect(page.editing.format).toHaveBeenCalledTimes(2);
  });

  it('leaves the editor its own keys (undo, delete)', async () => {
    const { page, press } = setup({ editing: true });

    expect(await press('KeyZ', ['Control'], inText)).toBe(false);
    expect(await press('Delete', [], inText)).toBe(false);
    expect(page.undoRedo.undo).not.toHaveBeenCalled();
  });

  it('keeps Ctrl+H for the editor, and Ctrl+F for the page', async () => {
    const { page, press } = setup({ editing: true });

    expect(await press('KeyH', ['Control'], inText)).toBe(false);
    expect(await press('KeyF', ['Control'], inText)).toBe(true);
    expect(page.findAndReplace.toggleMode).toHaveBeenCalledOnce();
    expect(page.findAndReplace.toggleMode).toHaveBeenCalledWith(false);
  });
});

describe('find and replace', () => {
  it('opens as find with Ctrl+F and as replace with Ctrl+H', async () => {
    const { page, press } = setup();

    await press('KeyF', ['Control']);
    await press('KeyH', ['Control']);

    expect(page.findAndReplace.toggleMode).toHaveBeenNthCalledWith(1, false);
    expect(page.findAndReplace.toggleMode).toHaveBeenNthCalledWith(2, true);
  });

  it('answers Escape and F3 only while it is open', async () => {
    const closed = setup();

    expect(await closed.press('Escape')).toBe(false);
    expect(await closed.press('F3')).toBe(false);
    expect(closed.page.findAndReplace.findNext).not.toHaveBeenCalled();

    const open = setup({ findActive: true });

    expect(await open.press('Escape')).toBe(true);
    expect(await open.press('F3')).toBe(true);
    expect(await open.press('F3', ['Shift'])).toBe(true);
    expect(open.page.findAndReplace.close).toHaveBeenCalledOnce();
    expect(open.page.findAndReplace.findNext).toHaveBeenCalledOnce();
    expect(open.page.findAndReplace.findPrev).toHaveBeenCalledOnce();
  });

  it('lets Escape stop the text first when find is open too', async () => {
    const { page, press } = setup({ editing: true, findActive: true });

    await press('Escape', [], inText);

    expect(page.editing.stop).toHaveBeenCalledOnce();
    expect(page.findAndReplace.close).not.toHaveBeenCalled();
  });
});
