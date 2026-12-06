/**
 * The layout rules of a note, as plain functions of plain data.
 *
 * `PageNote` wires them to its reactive state (each `computed` there is one
 * call into this file), so they run without a page, a DOM or Vue and can be
 * tested directly. Keep this file free of those: take values, return values.
 *
 * Sizes are stored as text: a number ("120") pins the size, anything else
 * ("Auto", "Minimum") lets the content decide.
 */
import { isNumeric } from '@stdlib/misc';

export type NoteSection = 'head' | 'body' | 'container';
export type NoteSizeProp = 'expanded' | 'collapsed';

/** A handle of a note's frame: the sides and corners one can drag. */
export type NoteSide = 'nw' | 'n' | 'ne' | 'w' | 'e' | 'sw' | 's' | 'se';

export interface NoteSectionsEnabled {
  head: boolean;
  body: boolean;
  container: boolean;
}

export interface NoteSizes {
  expanded: string;
  collapsed: string;
}

export function sizeToCSS(size: string): string {
  return isNumeric(size) ? `${size}px` : 'auto';
}

// Sections

export function numEnabledSections(enabled: NoteSectionsEnabled): number {
  return [enabled.head, enabled.body, enabled.container].filter(Boolean).length;
}

/** The first section from the top that is enabled. */
export function topSection(enabled: NoteSectionsEnabled): NoteSection {
  if (enabled.head) {
    return 'head';
  } else if (enabled.body) {
    return 'body';
  } else if (enabled.container) {
    return 'container';
  } else {
    throw new Error('No sections enabled');
  }
}

/** The last section that shows: a collapsed note shows only its top one. */
export function bottomSection(
  enabled: NoteSectionsEnabled,
  collapsed: boolean,
): NoteSection {
  if (collapsed) {
    return topSection(enabled);
  } else if (enabled.container) {
    return 'container';
  } else if (enabled.body) {
    return 'body';
  } else if (enabled.head) {
    return 'head';
  } else {
    throw new Error('No sections enabled');
  }
}

/** A collapsed note keeps only its top section visible (the head never hides). */
export function isSectionVisible(
  section: NoteSection,
  enabled: NoteSectionsEnabled,
  collapsed: boolean,
): boolean {
  if (!enabled[section]) {
    return false;
  }

  if (section === 'head') {
    return true;
  }

  return !collapsed || topSection(enabled) === section;
}

export function sizeProp(collapsed: boolean): NoteSizeProp {
  return collapsed ? 'collapsed' : 'expanded';
}

// Collapsing

export interface NoteCollapsingState {
  enabled: boolean;
  /** Collapsed state stored in the shared page. */
  shared: boolean;
  /** Each viewer collapses the note on their own, nothing is shared. */
  localCollapsing: boolean;
  /** Collapsed state kept on this device only. */
  local: boolean;
  readOnly: boolean;
}

/** Read-only pages cannot write the shared flag, so they collapse locally. */
export function collapsesLocally(
  state: Pick<NoteCollapsingState, 'readOnly' | 'localCollapsing'>,
): boolean {
  return state.readOnly || state.localCollapsing;
}

export function isCollapsed(state: NoteCollapsingState): boolean {
  if (!state.enabled) {
    return false;
  }

  return collapsesLocally(state) ? state.local : state.shared;
}

// Heights

export interface NoteSectionHeightInput {
  /** The new height while the user is resizing this very section. */
  resizingHeight?: number;
  collapsed: boolean;
  numEnabledSections: number;
  heights: NoteSizes;
}

export function sectionHeightCSS(input: NoteSectionHeightInput): string {
  if (input.resizingHeight != null) {
    return `${input.resizingHeight}px`;
  }

  if (input.collapsed && !isNumeric(input.heights.collapsed)) {
    // A lone section has nothing else to show: it folds away completely
    return input.numEnabledSections === 1
      ? '0px'
      : sizeToCSS(input.heights.expanded);
  }

  return sizeToCSS(input.heights[sizeProp(input.collapsed)]);
}

// Widths

export interface NoteParentContainer {
  horizontal: boolean;
  stretchChildren: boolean;
  /** The parent's own width is pinned. */
  pinned: boolean;
}

export interface NoteWidthInput {
  collapsed: boolean;
  widths: NoteSizes;
  /** On the page itself, or in a container whose notes are placed freely. */
  floating: boolean;
  /** `undefined` when the note sits straight on the page. */
  parent?: NoteParentContainer;
  /** The new width while the user is dragging a resize handle on this note. */
  resizingWidth?: number;
  hasContainer: boolean;
  numChildren: number;
}

/** Children of a vertical, stretching container take the container's width. */
export function isWidthStretched(
  input: Pick<NoteWidthInput, 'floating' | 'parent'>,
): boolean {
  return (
    input.parent != null &&
    !input.floating &&
    !input.parent.horizontal &&
    input.parent.stretchChildren
  );
}

export function widthSelf(
  input: Pick<NoteWidthInput, 'collapsed' | 'widths'>,
): string {
  // A collapsed note without a width of its own keeps the expanded one,
  // except "Minimum", which means shrink to the content
  if (
    input.collapsed &&
    !isNumeric(input.widths.collapsed) &&
    input.widths.collapsed !== 'Minimum'
  ) {
    return input.widths.expanded;
  }

  return input.widths[sizeProp(input.collapsed)];
}

/** Whether the width is fixed, by the note itself or by a stretching parent. */
export function isWidthPinned(input: NoteWidthInput): boolean {
  const stretched = isWidthStretched(input);

  const parentPinned = stretched && !!input.parent?.pinned;
  const selfPinned =
    (!stretched && isNumeric(widthSelf(input))) || input.resizingWidth != null;

  return parentPinned || selfPinned;
}

export function widthMinCSS(
  input: Pick<NoteWidthInput, 'hasContainer' | 'numChildren' | 'floating'>,
): string | undefined {
  if (input.hasContainer && input.numChildren === 0) {
    // An empty container still needs room to drop notes into
    return '167px';
  } else if (input.floating) {
    return '20px';
  } else {
    return undefined;
  }
}

export function widthFinalCSS(input: NoteWidthInput): string | undefined {
  if (input.resizingWidth != null) {
    return `${input.resizingWidth}px`;
  }

  if (isWidthStretched(input)) {
    return undefined;
  }

  const self = widthSelf(input);

  return isNumeric(self) ? `${self}px` : 'max-content';
}

/** The size-measuring target of a pinned width takes no room of its own. */
export function widthTargetCSS(input: NoteWidthInput): string | undefined {
  return isWidthPinned(input) ? '0px' : undefined;
}

// Cursor

export function noteCursor(input: {
  readOnly: boolean;
  editing: boolean;
  selected: boolean;
  hasLink: boolean;
}): 'auto' | 'default' | 'pointer' {
  if (input.readOnly) {
    return input.hasLink ? 'pointer' : 'auto';
  }

  if (input.editing) {
    return 'auto';
  }

  if (input.selected) {
    return 'default';
  }

  return input.hasLink ? 'pointer' : 'default';
}

// Links

export const OWN_PAGE_URL_PREFIX = 'https://deepnotes.app/pages/';

export function isExternalLink(url: string): boolean {
  return !url.startsWith(OWN_PAGE_URL_PREFIX);
}
