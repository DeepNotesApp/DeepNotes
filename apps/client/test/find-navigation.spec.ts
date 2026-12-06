import { Rect, Vec2 } from '@stdlib/misc';
import { describe, expect, it } from 'vitest';

import {
  compareReadingOrder,
  firstResult,
  nextResult,
  prevResult,
  type FindCursor,
} from '../src/code/pages/page/elems/find-navigation';

const at = (elem: number, editor: number, result: number): FindCursor => ({
  elem,
  editor,
  result,
});

// Two elements; the first has two editors (2 and 1 results), the second one
const counts = [[2, 1], [3]];

describe('find navigation', () => {
  it('starts at the first result', () => {
    expect(firstResult(counts)).toEqual(at(0, 0, 0));
    expect(firstResult([])).toBeNull();
    expect(firstResult([[]])).toBeNull();
  });

  it('visits every result once, in order, then wraps', () => {
    const visited: FindCursor[] = [];
    let cursor = firstResult(counts)!;

    for (let i = 0; i < 6; i++) {
      visited.push(cursor);
      cursor = nextResult(cursor, counts)!;
    }

    expect(visited).toEqual([
      at(0, 0, 0),
      at(0, 0, 1),
      at(0, 1, 0),
      at(1, 0, 0),
      at(1, 0, 1),
      at(1, 0, 2),
    ]);
    expect(cursor).toEqual(at(0, 0, 0));
  });

  it('goes back through them the other way, wrapping to the last', () => {
    expect(prevResult(at(1, 0, 0), counts)).toEqual(at(0, 1, 0));
    expect(prevResult(at(0, 1, 0), counts)).toEqual(at(0, 0, 1));
    expect(prevResult(at(0, 0, 0), counts)).toEqual(at(1, 0, 2));
  });

  it('never goes past the editors that have results', () => {
    // The head has no result: only the body is in the list. The old code
    // counted the head too and walked off the end of the list.
    const onlyBody = [[2]];

    expect(nextResult(at(0, 0, 1), onlyBody)).toEqual(at(0, 0, 0));
    expect(prevResult(at(0, 0, 0), onlyBody)).toEqual(at(0, 0, 1));
  });

  it('with a single result, next and previous stay on it', () => {
    expect(nextResult(at(0, 0, 0), [[1]])).toEqual(at(0, 0, 0));
    expect(prevResult(at(0, 0, 0), [[1]])).toEqual(at(0, 0, 0));
  });

  it('copes with no results at all', () => {
    expect(nextResult(at(0, 0, 0), [])).toBeNull();
    expect(prevResult(at(0, 0, 0), [[0]])).toBeNull();
  });

  it('skips editors that lost all their results (after replacing)', () => {
    expect(nextResult(at(0, 0, 1), [[2, 0], [3]])).toEqual(at(1, 0, 0));
    expect(prevResult(at(1, 0, 0), [[2, 0], [3]])).toEqual(at(0, 0, 1));
  });

  it('after a replacement the cursor may point at nothing: next is what follows', () => {
    // The result at index 1 was replaced away and the one after it slid into
    // index 1; the caller steps back one (to 0) and asks for the next.
    expect(nextResult(at(0, 0, 0), [[2], [3]])).toEqual(at(0, 0, 1));
    // The last result of an editor was replaced: the cursor sits past the end
    expect(nextResult(at(0, 0, 2), [[2], [3]])).toEqual(at(1, 0, 0));
    // Stepped back before the start
    expect(nextResult(at(0, 0, -1), [[2], [3]])).toEqual(at(0, 0, 0));
  });
});

describe('compareReadingOrder', () => {
  const rect = (x: number, y: number) =>
    new Rect(new Vec2(x - 5, y - 5), new Vec2(x + 5, y + 5));

  it('reads top to bottom, then left to right', () => {
    const items = [rect(50, 100), rect(10, 100), rect(90, 0), rect(10, 50)];

    expect(
      [...items].sort(compareReadingOrder).map((r) => [r.center.x, r.center.y]),
    ).toEqual([
      [90, 0],
      [10, 50],
      [10, 100],
      [50, 100],
    ]);
  });
});
