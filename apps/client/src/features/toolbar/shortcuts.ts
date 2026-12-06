/**
 * The keyboard shortcuts, as data: what each one is, and where it works. What
 * each one does is in `composables/use-keyboard-shortcuts.ts`; the toolbar's
 * tooltips are checked against this by `test/shortcuts.spec.ts`, so that what
 * is advertised is what works.
 *
 * Where a shortcut works:
 * - `text`: the cursor is in the text of a note or arrow being edited;
 * - `page`: anywhere in the page (find and replace);
 * - `canvas`: no text field has the focus (the shortcuts act on the selection).
 *
 * A binding is its modifiers (`Control` is Cmd on a Mac) and the key (`code`).
 */

export type Mod = 'Alt' | 'Control' | 'Shift';
export type Binding = readonly [mods: readonly Mod[], code: string];

const none: readonly Mod[] = [];
const ctrl: readonly Mod[] = ['Control'];
const alt: readonly Mod[] = ['Alt'];
const ctrlShift: readonly Mod[] = ['Control', 'Shift'];
const altShift: readonly Mod[] = ['Alt', 'Shift'];

export const keymap = {
  text: {
    stopEditing: [none, 'Escape'],

    clearFormatting: [ctrl, 'Space'],

    heading1: [alt, 'Digit1'],
    heading2: [alt, 'Digit2'],
    heading3: [alt, 'Digit3'],
    removeHeading: [alt, 'Digit0'],

    insertLink: [ctrl, 'KeyK'],
    removeLink: [ctrlShift, 'KeyK'],

    inlineMath: [ctrl, 'KeyM'],
    mathBlock: [ctrlShift, 'KeyM'],

    blockquote: [altShift, 'KeyQ'],
    codeBlock: [altShift, 'KeyC'],
    rule: [altShift, 'KeyR'],
    image: [altShift, 'KeyI'],
    youtube: [altShift, 'KeyY'],
    table: [altShift, 'KeyT'],
  },

  page: {
    closeFind: [none, 'Escape'],
    findNext: [none, 'F3'],
    findPrevious: [['Shift'], 'F3'],
    find: [ctrl, 'KeyF'],
    replace: [ctrl, 'KeyH'],
  },

  canvas: {
    cut: [ctrl, 'KeyX'],
    copy: [ctrl, 'KeyC'],
    paste: [ctrl, 'KeyV'],
    duplicate: [ctrl, 'KeyD'],

    undo: [ctrl, 'KeyZ'],
    redo: [ctrl, 'KeyY'],

    selectAll: [ctrl, 'KeyA'],
    delete: [none, 'Delete'],

    screenshot: [altShift, 'KeyS'],

    bold: [ctrl, 'KeyB'],
    italic: [ctrl, 'KeyI'],
    strike: [ctrlShift, 'KeyX'],
    underline: [ctrl, 'KeyU'],
    clearFormatting: [ctrl, 'Space'],

    alignLeft: [ctrlShift, 'KeyL'],
    alignCenter: [ctrlShift, 'KeyE'],
    alignRight: [ctrlShift, 'KeyR'],
    justify: [ctrlShift, 'KeyJ'],
    highlight: [ctrlShift, 'KeyH'],

    subscript: [ctrl, 'Comma'],
    superscript: [ctrl, 'Period'],
    insertLink: [ctrl, 'KeyK'],
    removeLink: [ctrlShift, 'KeyK'],
    code: [ctrl, 'KeyE'],

    heading1: [alt, 'Digit1'],
    heading2: [alt, 'Digit2'],
    heading3: [alt, 'Digit3'],
    removeHeading: [alt, 'Digit0'],

    orderedList: [ctrlShift, 'Digit7'],
    bulletList: [ctrlShift, 'Digit8'],
    checklist: [ctrlShift, 'Digit9'],

    blockquote: [altShift, 'KeyQ'],
    codeBlock: [altShift, 'KeyC'],

    inlineMath: [ctrl, 'KeyM'],
    mathBlock: [ctrlShift, 'KeyM'],
    rule: [altShift, 'KeyR'],
    image: [altShift, 'KeyI'],
    youtube: [altShift, 'KeyY'],
    table: [altShift, 'KeyT'],

    edit: [none, 'F2'],
    // Goes back a page with nothing selected; else starts editing, emptied
    backspace: [none, 'Backspace'],

    nudgeLeft: [none, 'ArrowLeft'],
    nudgeRight: [none, 'ArrowRight'],
    nudgeUp: [none, 'ArrowUp'],
    nudgeDown: [none, 'ArrowDown'],
  },
} as const satisfies Record<string, Record<string, Binding>>;

export type Scope = keyof typeof keymap;
export type ShortcutId<S extends Scope> = keyof (typeof keymap)[S] & string;

/** The ids of the scope whose binding the event is (several if a binding is shared). */
export function matching<S extends Scope>(
  scope: S,
  event: { code: string },
  modsMatch: (mods: Mod[]) => boolean,
): ShortcutId<S>[] {
  return (Object.entries(keymap[scope]) as [ShortcutId<S>, Binding][])
    .filter(([, [mods, code]]) => code === event.code && modsMatch([...mods]))
    .map(([id]) => id);
}

const keyNames: Record<string, string> = {
  Comma: ',',
  Period: '.',
};

/** How a binding is written for people: `Ctrl + Shift + K`. */
export function bindingLabel(
  [mods, code]: Binding,
  names: { ctrl: string; alt: string },
) {
  const key =
    keyNames[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Arrow/, '');

  return [
    ...mods.map((mod) =>
      mod === 'Control' ? names.ctrl : mod === 'Alt' ? names.alt : mod,
    ),
    key,
  ].join(' + ');
}
