/**
 * Where notes must move to line up. Pure: takes the notes' rectangles (all in
 * the same space), returns how far each one moves along `axis`.
 */
import type { Rect } from '@stdlib/misc';

export type Alignment =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'centerHorizontal'
  | 'centerVertical';

export function alignmentAxis(alignment: Alignment): 'x' | 'y' {
  return alignment === 'left' ||
    alignment === 'right' ||
    alignment === 'centerHorizontal'
    ? 'x'
    : 'y';
}

/** One offset per rect, in the same order; add it to the note's position. */
export function alignmentOffsets(
  rects: readonly Rect[],
  alignment: Alignment,
): number[] {
  if (rects.length === 0) {
    return [];
  }

  const axis = alignmentAxis(alignment);

  switch (alignment) {
    case 'left':
    case 'top': {
      const min = Math.min(...rects.map((rect) => rect.topLeft[axis]));

      return rects.map((rect) => min - rect.topLeft[axis]);
    }
    case 'right':
    case 'bottom': {
      const max = Math.max(...rects.map((rect) => rect.bottomRight[axis]));

      return rects.map((rect) => max - rect.bottomRight[axis]);
    }
    case 'centerHorizontal':
    case 'centerVertical': {
      const mean =
        rects.reduce((sum, rect) => sum + rect.center[axis], 0) / rects.length;

      return rects.map((rect) => mean - rect.center[axis]);
    }
  }
}
