import { describe, expect, it } from 'vitest';

import {
  bottomSection,
  isCollapsed,
  isExternalLink,
  isSectionVisible,
  isWidthPinned,
  isWidthStretched,
  noteCursor,
  numEnabledSections,
  sectionHeightCSS,
  sizeProp,
  sizeToCSS,
  topSection,
  widthFinalCSS,
  widthMinCSS,
  widthSelf,
  widthTargetCSS,
  type NoteSectionsEnabled,
  type NoteWidthInput,
} from '../src/features/canvas/notes/note-layout';
import { INoteCollab } from '../src/features/canvas/notes/note-collab';

const sections = (
  head: boolean,
  body: boolean,
  container: boolean,
): NoteSectionsEnabled => ({ head, body, container });

const widthInput = (over: Partial<NoteWidthInput> = {}): NoteWidthInput => ({
  collapsed: false,
  widths: { expanded: 'Auto', collapsed: 'Auto' },
  floating: true,
  hasContainer: false,
  numChildren: 0,
  ...over,
});

describe('a new note (the defaults every page stores)', () => {
  const collab = INoteCollab().parse({});

  it('is a plain head-only, expanded, auto-sized note', () => {
    const enabled = {
      head: collab.head.enabled,
      body: collab.body.enabled,
      container: collab.container.enabled,
    };

    expect(enabled).toEqual(sections(true, false, false));
    expect(topSection(enabled)).toBe('head');
    expect(bottomSection(enabled, false)).toBe('head');
    expect(numEnabledSections(enabled)).toBe(1);
    expect(
      widthFinalCSS(widthInput({ widths: collab.width, floating: true })),
    ).toBe('max-content');
  });
});

describe('sizeToCSS', () => {
  it('pins numbers and lets everything else size itself', () => {
    expect(sizeToCSS('120')).toBe('120px');
    expect(sizeToCSS('12.5')).toBe('12.5px');
    expect(sizeToCSS('Auto')).toBe('auto');
    expect(sizeToCSS('Minimum')).toBe('auto');
    expect(sizeToCSS('')).toBe('auto');
  });
});

describe('sections', () => {
  it('counts the enabled sections', () => {
    expect(numEnabledSections(sections(false, false, false))).toBe(0);
    expect(numEnabledSections(sections(true, false, true))).toBe(2);
    expect(numEnabledSections(sections(true, true, true))).toBe(3);
  });

  it('puts the head above the body above the container', () => {
    expect(topSection(sections(true, true, true))).toBe('head');
    expect(topSection(sections(false, true, true))).toBe('body');
    expect(topSection(sections(false, false, true))).toBe('container');
    expect(bottomSection(sections(true, true, true), false)).toBe('container');
    expect(bottomSection(sections(true, true, false), false)).toBe('body');
    expect(bottomSection(sections(true, false, false), false)).toBe('head');
  });

  it('shows only the top section when collapsed', () => {
    expect(bottomSection(sections(true, true, true), true)).toBe('head');
    expect(bottomSection(sections(false, true, true), true)).toBe('body');
  });

  it('refuses a note with no section at all', () => {
    expect(() => topSection(sections(false, false, false))).toThrow(
      'No sections enabled',
    );
    expect(() => bottomSection(sections(false, false, false), false)).toThrow(
      'No sections enabled',
    );
  });

  it('hides disabled sections, and below the top one when collapsed', () => {
    const all = sections(true, true, true);

    for (const section of ['head', 'body', 'container'] as const) {
      expect(isSectionVisible(section, all, false)).toBe(true);
    }

    expect(isSectionVisible('head', all, true)).toBe(true);
    expect(isSectionVisible('body', all, true)).toBe(false);
    expect(isSectionVisible('container', all, true)).toBe(false);

    // Without a head, the body is the top section and stays
    const noHead = sections(false, true, true);
    expect(isSectionVisible('head', noHead, false)).toBe(false);
    expect(isSectionVisible('body', noHead, true)).toBe(true);
    expect(isSectionVisible('container', noHead, true)).toBe(false);
  });

  it('picks the size property from the collapsed state', () => {
    expect(sizeProp(true)).toBe('collapsed');
    expect(sizeProp(false)).toBe('expanded');
  });
});

describe('collapsing', () => {
  const state = {
    enabled: true,
    shared: false,
    localCollapsing: false,
    local: false,
    readOnly: false,
  };

  it('never collapses when the feature is off, whatever is stored', () => {
    expect(
      isCollapsed({ ...state, enabled: false, shared: true, local: true }),
    ).toBe(false);
  });

  it('follows the shared flag on a writable page', () => {
    expect(isCollapsed({ ...state, shared: true, local: false })).toBe(true);
    expect(isCollapsed({ ...state, shared: false, local: true })).toBe(false);
  });

  it('follows the device-only flag with local collapsing or on a read-only page', () => {
    expect(
      isCollapsed({
        ...state,
        localCollapsing: true,
        shared: true,
        local: false,
      }),
    ).toBe(false);
    expect(
      isCollapsed({ ...state, readOnly: true, shared: false, local: true }),
    ).toBe(true);
  });
});

describe('section height', () => {
  const heights = (expanded: string, collapsed: string) => ({
    expanded,
    collapsed,
  });

  it('follows the pointer while the section is being resized', () => {
    expect(
      sectionHeightCSS({
        resizingHeight: 88,
        collapsed: true,
        numEnabledSections: 1,
        heights: heights('Auto', 'Auto'),
      }),
    ).toBe('88px');
  });

  it('uses the stored height of the current state', () => {
    const base = { numEnabledSections: 2, heights: heights('200', '30') };

    expect(sectionHeightCSS({ ...base, collapsed: false })).toBe('200px');
    expect(sectionHeightCSS({ ...base, collapsed: true })).toBe('30px');
    expect(
      sectionHeightCSS({
        collapsed: false,
        numEnabledSections: 2,
        heights: heights('Auto', '30'),
      }),
    ).toBe('auto');
  });

  it('keeps the expanded height of a collapsed section with no height of its own', () => {
    expect(
      sectionHeightCSS({
        collapsed: true,
        numEnabledSections: 2,
        heights: heights('200', 'Auto'),
      }),
    ).toBe('200px');
  });

  it('folds a lone collapsed section away', () => {
    expect(
      sectionHeightCSS({
        collapsed: true,
        numEnabledSections: 1,
        heights: heights('200', 'Auto'),
      }),
    ).toBe('0px');
  });
});

describe('width', () => {
  const stretching = {
    horizontal: false,
    stretchChildren: true,
    pinned: false,
  };

  it('stretches in a vertical container that stretches its children', () => {
    const child = widthInput({ floating: false, parent: stretching });

    expect(isWidthStretched(child)).toBe(true);
    expect(widthFinalCSS(child)).toBeUndefined();
  });

  it.each([
    ['a horizontal container', { ...stretching, horizontal: true }, false],
    [
      'a container that does not stretch',
      { ...stretching, stretchChildren: false },
      false,
    ],
    ['a freely placed child', stretching, true],
  ])('does not stretch in %s', (_name, parent, floating) => {
    expect(isWidthStretched(widthInput({ parent, floating }))).toBe(false);
  });

  it('does not stretch on the page', () => {
    expect(isWidthStretched(widthInput({ floating: false }))).toBe(false);
  });

  it('is as wide as the content unless a number is stored', () => {
    expect(widthFinalCSS(widthInput())).toBe('max-content');
    expect(
      widthFinalCSS(
        widthInput({ widths: { expanded: '300', collapsed: 'Auto' } }),
      ),
    ).toBe('300px');
  });

  it('measures the width of the state it is in', () => {
    const widths = { expanded: '300', collapsed: '100' };

    expect(widthSelf({ collapsed: false, widths })).toBe('300');
    expect(widthSelf({ collapsed: true, widths })).toBe('100');
  });

  it('keeps the expanded width when collapsed without a width of its own', () => {
    const expanded = '300';

    expect(
      widthSelf({ collapsed: true, widths: { expanded, collapsed: 'Auto' } }),
    ).toBe('300');
    // "Minimum" is a width of its own: shrink to the content
    expect(
      widthSelf({
        collapsed: true,
        widths: { expanded, collapsed: 'Minimum' },
      }),
    ).toBe('Minimum');
    expect(
      widthFinalCSS(
        widthInput({
          collapsed: true,
          widths: { expanded, collapsed: 'Minimum' },
        }),
      ),
    ).toBe('max-content');
  });

  it('follows the pointer while resizing', () => {
    const input = widthInput({
      resizingWidth: 222,
      parent: stretching,
      floating: false,
    });

    expect(widthFinalCSS(input)).toBe('222px');
    // An active resize pins the note, even one the parent would stretch
    expect(isWidthPinned(input)).toBe(true);
    expect(isWidthPinned(widthInput({ resizingWidth: 222 }))).toBe(true);
  });

  it('pins by its own number, or by a pinned stretching parent', () => {
    const pinnedSelf = widthInput({
      widths: { expanded: '300', collapsed: 'Auto' },
    });
    expect(isWidthPinned(pinnedSelf)).toBe(true);
    expect(widthTargetCSS(pinnedSelf)).toBe('0px');

    expect(isWidthPinned(widthInput())).toBe(false);
    expect(widthTargetCSS(widthInput())).toBeUndefined();

    const underPinnedParent = widthInput({
      floating: false,
      parent: { ...stretching, pinned: true },
    });
    expect(isWidthPinned(underPinnedParent)).toBe(true);

    // A stretched child ignores its own number: the parent decides
    expect(
      isWidthPinned(
        widthInput({
          floating: false,
          parent: stretching,
          widths: { expanded: '300', collapsed: 'Auto' },
        }),
      ),
    ).toBe(false);
  });

  it('keeps room for an empty container, then for a floating note', () => {
    expect(
      widthMinCSS({ hasContainer: true, numChildren: 0, floating: false }),
    ).toBe('167px');
    expect(
      widthMinCSS({ hasContainer: true, numChildren: 0, floating: true }),
    ).toBe('167px');
    expect(
      widthMinCSS({ hasContainer: true, numChildren: 2, floating: true }),
    ).toBe('20px');
    expect(
      widthMinCSS({ hasContainer: false, numChildren: 0, floating: true }),
    ).toBe('20px');
    expect(
      widthMinCSS({ hasContainer: false, numChildren: 0, floating: false }),
    ).toBeUndefined();
  });
});

describe('cursor', () => {
  const base = {
    readOnly: false,
    editing: false,
    selected: false,
    hasLink: false,
  };

  it('points at links, except while editing or on a selected note', () => {
    expect(noteCursor({ ...base, hasLink: true })).toBe('pointer');
    expect(noteCursor({ ...base, hasLink: true, selected: true })).toBe(
      'default',
    );
    expect(noteCursor({ ...base, hasLink: true, editing: true })).toBe('auto');
    expect(noteCursor(base)).toBe('default');
    expect(noteCursor({ ...base, selected: true })).toBe('default');
    expect(noteCursor({ ...base, editing: true })).toBe('auto');
  });

  it('on a read-only page only a link changes the cursor', () => {
    expect(noteCursor({ ...base, readOnly: true })).toBe('auto');
    expect(
      noteCursor({ ...base, readOnly: true, editing: true, selected: true }),
    ).toBe('auto');
    expect(
      noteCursor({ ...base, readOnly: true, hasLink: true, selected: true }),
    ).toBe('pointer');
  });
});

describe('links', () => {
  it('sees links to other DeepNotes pages as internal', () => {
    expect(isExternalLink('https://deepnotes.app/pages/abc')).toBe(false);
    expect(isExternalLink('https://example.com')).toBe(true);
    expect(isExternalLink('https://deepnotes.app/whitepaper')).toBe(true);
    // A look-alike host must not pass as internal
    expect(isExternalLink('https://deepnotes.app.evil.example/pages/x')).toBe(
      true,
    );
    expect(isExternalLink('')).toBe(true);
  });
});
