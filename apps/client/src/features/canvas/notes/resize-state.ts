import type { Rect } from '@stdlib/misc';

import type { NoteSection } from './note';

/** A note being resized: where it was and where the pointer put it. */
export interface NoteResizeState {
  active?: boolean;

  oldWorldRect: Rect;
  newWorldRect: Rect;

  section?: NoteSection;

  oldResizeRect: Rect;
  newResizeRect: Rect;
}
