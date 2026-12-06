/**
 * Moving between find results. Every result has a place: which element, which
 * of its editors that have results, and which result in that editor. This is
 * the order they are visited in, on plain numbers.
 */
import type { Rect } from '@stdlib/misc';

export interface FindCursor {
  elem: number;
  editor: number;
  result: number;
}

/** `counts[elem][editor]` is the number of results in that editor. */
export type FindCounts = number[][];

function positions(counts: FindCounts): FindCursor[] {
  const result: FindCursor[] = [];

  counts.forEach((editors, elem) =>
    editors.forEach((count, editor) => {
      for (let i = 0; i < count; i++) {
        result.push({ elem, editor, result: i });
      }
    }),
  );

  return result;
}

function compare(a: FindCursor, b: FindCursor): number {
  return a.elem - b.elem || a.editor - b.editor || a.result - b.result;
}

/** The first result, if there is any. */
export function firstResult(counts: FindCounts): FindCursor | null {
  return positions(counts)[0] ?? null;
}

/**
 * The result after `cursor`, wrapping to the first. The cursor may point at a
 * result that is gone (after a replacement): the next one is simply the first
 * that comes after that place.
 */
export function nextResult(
  cursor: FindCursor,
  counts: FindCounts,
): FindCursor | null {
  const all = positions(counts);

  return (
    all.find((position) => compare(position, cursor) > 0) ?? all[0] ?? null
  );
}

/** The result before `cursor`, wrapping to the last. */
export function prevResult(
  cursor: FindCursor,
  counts: FindCounts,
): FindCursor | null {
  const all = positions(counts);

  return (
    [...all].reverse().find((position) => compare(position, cursor) < 0) ??
    all[all.length - 1] ??
    null
  );
}

/** Reading order of elements on one level: top to bottom, then left to right. */
export function compareReadingOrder(a: Rect, b: Rect): number {
  return a.center.y !== b.center.y
    ? a.center.y - b.center.y
    : a.center.x - b.center.x;
}
