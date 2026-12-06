/**
 * The arithmetic of resizing notes by a handle. Pure: rectangles in, rectangles
 * out; `resizing.ts` reads the pointer and the DOM and applies the results.
 *
 * Two rectangles per note: the *resize rect* is the part being resized (the
 * whole note, or one section of it) and the *world rect* is the whole note.
 */
import { Rect, Vec2 } from '@stdlib/misc';

import type { NoteSide } from './note-layout';

/**
 * The resize rect of the note under the pointer. The sides named by `side`
 * follow the pointer; with `mirror` (Ctrl) the opposite sides move the other
 * way, so the note grows around its centre.
 *
 * It always starts from `start`, so letting go of Ctrl mid-drag puts the
 * opposite sides back.
 */
export function resizeRectToPointer(
  start: Rect,
  side: NoteSide,
  pointer: Vec2,
  mirror: boolean,
): Rect {
  const rect = new Rect(start);
  const mirrored = new Vec2(
    start.center.x + start.center.x - pointer.x,
    start.center.y + start.center.y - pointer.y,
  );

  if (side.includes('w')) {
    rect.topLeft.x = pointer.x;
    if (mirror) rect.bottomRight.x = mirrored.x;
  }
  if (side.includes('n')) {
    rect.topLeft.y = pointer.y;
    if (mirror) rect.bottomRight.y = mirrored.y;
  }
  if (side.includes('e')) {
    rect.bottomRight.x = pointer.x;
    if (mirror) rect.topLeft.x = mirrored.x;
  }
  if (side.includes('s')) {
    rect.bottomRight.y = pointer.y;
    if (mirror) rect.topLeft.y = mirrored.y;
  }

  return rect;
}

export interface NoteResizeRects {
  oldResizeRect: Rect;
  newResizeRect: Rect;
  oldWorldRect: Rect;
}

/**
 * Every selected note changes by the same amount as the one being dragged:
 * the same width and/or height (on the dragged axes) and the same shift of its
 * top left corner.
 */
export function resizeSelectedNote(
  active: Pick<NoteResizeRects, 'oldResizeRect' | 'newResizeRect'>,
  note: NoteResizeRects,
  side: NoteSide,
): { newResizeRect: Rect; newWorldRect: Rect } {
  const posDiff = active.newResizeRect.topLeft.sub(
    active.oldResizeRect.topLeft,
  );
  const sizeDiff = active.newResizeRect.size.sub(active.oldResizeRect.size);

  const newResizeRect = new Rect(note.newResizeRect);

  if (side.includes('w') || side.includes('e')) {
    newResizeRect.size = new Vec2(
      active.newResizeRect.size.x,
      newResizeRect.size.y,
    );
  }

  if (side.includes('n') || side.includes('s')) {
    newResizeRect.size = new Vec2(
      newResizeRect.size.x,
      active.newResizeRect.size.y,
    );
  }

  const newWorldTopLeft = note.oldWorldRect.topLeft.add(posDiff);

  return {
    newResizeRect,
    newWorldRect: new Rect(
      newWorldTopLeft,
      newWorldTopLeft.add(note.oldWorldRect.size.add(sizeDiff)),
    ),
  };
}

/** What a finished resize writes to the page, for one note. */
export function resizeOutcome(
  note: NoteResizeRects & { newWorldRect: Rect },
  anchor: Vec2,
  resizedSection: boolean,
): { width?: number; height?: number; posDiff: Vec2 } {
  const { oldResizeRect, newResizeRect, oldWorldRect, newWorldRect } = note;

  // The note's position is where its anchor sits, so it moves with the anchor
  const posDiff = newWorldRect.topLeft
    .add(newWorldRect.size.mul(anchor))
    .sub(oldWorldRect.topLeft.add(oldWorldRect.size.mul(anchor)));

  return {
    width:
      newResizeRect.size.x !== oldResizeRect.size.x
        ? newResizeRect.size.x
        : undefined,
    height:
      resizedSection && newResizeRect.size.y !== oldResizeRect.size.y
        ? newResizeRect.size.y
        : undefined,
    posDiff,
  };
}
