import { Rect, Vec2 } from '@stdlib/misc';
import { describe, expect, it } from 'vitest';

import {
  ARROW_OFFSET,
  arrowAngles,
  arrowHeadPos,
  arrowCurveControls,
  arrowNormals,
  isArrowInterregional,
  isArrowSelf,
  isArrowValid,
  type ArrowFacts,
  type ArrowNoteFacts,
} from '../src/features/canvas/arrows/arrow-geometry';

const page = { name: 'page' };
const island = { name: 'island' };

const note = (
  id: string,
  over: Partial<ArrowNoteFacts> = {},
): ArrowNoteFacts => ({
  id,
  loaded: true,
  visible: true,
  dragging: false,
  region: page,
  islandRoot: island,
  ...over,
});

const facts = (over: Partial<ArrowFacts> = {}): ArrowFacts => ({
  exists: true,
  source: note('a'),
  target: note('b'),
  region: page,
  ...over,
});

describe('isArrowValid', () => {
  it('accepts an arrow between two ready notes in the same place', () => {
    expect(isArrowValid(facts())).toBe(true);
  });

  it('rejects an arrow that was deleted, or with a missing end', () => {
    expect(isArrowValid(facts({ exists: false }))).toBe(false);
    expect(isArrowValid(facts({ source: undefined }))).toBe(false);
    expect(isArrowValid(facts({ target: undefined }))).toBe(false);
  });

  it.each([
    ['not loaded yet', { loaded: false }],
    ['hidden (inside a collapsed note)', { visible: false }],
  ])('rejects an end that is %s', (_name, over) => {
    expect(isArrowValid(facts({ source: note('a', over) }))).toBe(false);
    expect(isArrowValid(facts({ target: note('b', over) }))).toBe(false);
  });

  it('accepts an arrow from a note to itself', () => {
    const self = facts({ target: note('a') });

    expect(isArrowValid(self)).toBe(true);
    expect(isArrowSelf(self)).toBe(true);
    expect(isArrowSelf(facts())).toBe(false);
    expect(isArrowSelf(facts({ target: undefined }))).toBe(false);
  });

  it('needs the arrow to live in the region of one of its ends', () => {
    const inner = { name: 'inner' };

    expect(isArrowValid(facts({ region: inner }))).toBe(false);
    expect(
      isArrowValid(
        facts({ region: inner, target: note('b', { region: inner }) }),
      ),
    ).toBe(true);
  });

  it('rejects ends that lay out in different islands', () => {
    expect(isArrowValid(facts({ target: note('b', { islandRoot: {} }) }))).toBe(
      false,
    );
  });

  it('while one end follows the pointer, only the other end has to exist', () => {
    expect(
      isArrowValid(
        facts({ looseEnd: 'source', source: undefined, target: note('b') }),
      ),
    ).toBe(true);
    expect(
      isArrowValid(
        facts({ looseEnd: 'target', target: undefined, source: note('a') }),
      ),
    ).toBe(true);
    expect(isArrowValid(facts({ looseEnd: 'source', target: undefined }))).toBe(
      false,
    );
    // Ready or not, nothing else is checked then
    expect(
      isArrowValid(
        facts({
          looseEnd: 'target',
          source: note('a', { loaded: false, visible: false }),
          target: undefined,
        }),
      ),
    ).toBe(true);
  });
});

describe('isArrowInterregional', () => {
  const valid = (over: Partial<ArrowFacts> = {}) =>
    isArrowInterregional({ ...facts(over), valid: isArrowValid(facts(over)) });

  it('is false for notes side by side in one region', () => {
    expect(valid()).toBe(false);
  });

  it('is true across regions, with a dragged end, or with a loose end', () => {
    const inner = { name: 'inner' };

    expect(valid({ target: note('b', { region: inner }) })).toBe(true);
    expect(valid({ source: note('a', { dragging: true }) })).toBe(true);
    expect(valid({ looseEnd: 'target', target: undefined })).toBe(true);
  });

  it('is false for an arrow that is not valid', () => {
    expect(isArrowInterregional({ ...facts(), valid: false })).toBe(false);
  });
});

const v = (x: number, y: number) => new Vec2(x, y);
const ones = { source: v(1, 1), target: v(1, 1) };
const noAnchors = { source: null, target: null };

describe('arrowNormals', () => {
  it('points at a pointer straight below, which has no size', () => {
    // An arrow being drawn: every side of the pointer is as close
    const normals = arrowNormals({
      pos: { source: v(0, 0), target: v(0, 100) },
      halfSize: { source: v(10, 10), target: v(0, 0) },
      anchor: noAnchors,
    });

    expect(normals.source).toEqual(v(0, 1));
    expect(normals.target).toEqual(v(0, -1));
  });

  it('leaves the facing sides of notes side by side', () => {
    // Target is to the right of the source, on the same height
    const normals = arrowNormals({
      pos: { source: v(0, 0), target: v(100, 0) },
      halfSize: { source: v(10, 10), target: v(10, 10) },
      anchor: noAnchors,
    });

    expect(normals.source).toEqual(v(1, 0));
    expect(normals.target).toEqual(v(-1, 0));
  });

  it('leaves the facing sides of notes one above the other', () => {
    const normals = arrowNormals({
      pos: { source: v(0, 100), target: v(0, 0) },
      halfSize: { source: v(10, 10), target: v(10, 10) },
      anchor: noAnchors,
    });

    expect(normals.source).toEqual(v(0, -1));
    expect(normals.target).toEqual(v(0, 1));
  });

  it('picks the closer sides when the target is diagonal', () => {
    // Far to the right, a little below: horizontal sides are closer
    const wide = arrowNormals({
      pos: { source: v(0, 0), target: v(200, 20) },
      halfSize: { source: v(10, 10), target: v(10, 10) },
      anchor: noAnchors,
    });

    expect(wide.source).toEqual(v(1, 0));
    expect(wide.target).toEqual(v(-1, 0));

    // Far below, a little to the right: vertical sides are closer
    const tall = arrowNormals({
      pos: { source: v(0, 0), target: v(20, 200) },
      halfSize: { source: v(10, 10), target: v(10, 10) },
      anchor: noAnchors,
    });

    expect(tall.source).toEqual(v(0, 1));
    expect(tall.target).toEqual(v(0, -1));
  });

  it('accounts for the size of the notes', () => {
    // A very wide source: leaving by its bottom is closer than by its right
    const normals = arrowNormals({
      pos: { source: v(0, 0), target: v(50, 200) },
      halfSize: { source: v(100, 5), target: v(5, 5) },
      anchor: noAnchors,
    });

    expect(normals.source).toEqual(v(0, 1));
  });

  it('keeps a fixed anchor and chooses only the other end', () => {
    const normals = arrowNormals({
      pos: { source: v(0, 0), target: v(100, 0) },
      halfSize: ones,
      anchor: { source: { x: 0, y: -1 }, target: null },
    });

    expect(normals.source).toEqual(v(0, -1));
    expect(normals.target.length()).toBe(1);

    const both = arrowNormals({
      pos: { source: v(0, 0), target: v(100, 0) },
      halfSize: ones,
      anchor: { source: { x: 0, y: -1 }, target: { x: 1, y: 0 } },
    });

    expect(both).toEqual({ source: v(0, -1), target: v(1, 0) });
  });

  it('loops a self arrow out of the right side and back into the top', () => {
    const normals = arrowNormals({
      pos: { source: v(5, 5), target: v(5, 5) },
      halfSize: ones,
      anchor: noAnchors,
      self: true,
    });

    expect(normals).toEqual({ source: v(1, 0), target: v(0, -1) });
  });

  it.each([
    ['source', { x: 0, y: 1 }, { x: -1, y: 0 }],
    ['source', { x: -1, y: 0 }, { x: 0, y: 1 }],
    ['target', { x: 1, y: 0 }, { x: 0, y: -1 }],
    ['target', { x: 0, y: -1 }, { x: 1, y: 0 }],
  ] as const)(
    'a self arrow with only its %s anchored (%j) takes the next side (%j) for the other end',
    (end, anchored, other) => {
      const normals = arrowNormals({
        pos: { source: v(0, 0), target: v(0, 0) },
        halfSize: ones,
        anchor: {
          source: end === 'source' ? anchored : null,
          target: end === 'target' ? anchored : null,
        },
        self: true,
      });

      expect(normals[end]).toEqual(v(anchored.x, anchored.y));
      expect(normals[end === 'source' ? 'target' : 'source']).toEqual(
        v(other.x, other.y),
      );
    },
  );

  it('copes with two ends on the same spot', () => {
    const normals = arrowNormals({
      pos: { source: v(5, 5), target: v(5, 5) },
      halfSize: ones,
      anchor: noAnchors,
    });

    expect(normals.source.x + normals.source.y).toBe(0);
  });
});

describe('arrowHeadPos', () => {
  const base = {
    pos: v(0, 0),
    otherPos: v(100, 0),
    halfSize: v(10, 5),
    anchor: null,
    normal: v(1, 0),
  };

  it('curves leave just outside the side they face', () => {
    expect(arrowHeadPos({ ...base, bodyType: 'curve' })).toEqual(
      v(10 + ARROW_OFFSET, 0),
    );
    expect(
      arrowHeadPos({ ...base, bodyType: 'curve', normal: v(0, -1) }),
    ).toEqual(v(0, -(5 + ARROW_OFFSET)));
  });

  it('a fixed anchor beats the facing side', () => {
    expect(
      arrowHeadPos({
        ...base,
        bodyType: 'curve',
        anchor: { x: -1, y: 0 },
      }),
    ).toEqual(v(-(10 + ARROW_OFFSET), 0));
  });

  it('a line ends where it crosses the note, just outside', () => {
    const noteRect = new Rect(v(-10, -5), v(10, 5));

    const head = arrowHeadPos({ ...base, bodyType: 'line', noteRect });

    expect(head.x).toBeCloseTo(10 + ARROW_OFFSET);
    expect(head.y).toBeCloseTo(0);
  });

  it('a line with no note (an end on the pointer) ends at the position', () => {
    expect(arrowHeadPos({ ...base, bodyType: 'line' })).toEqual(base.pos);
  });
});

describe('arrowAngles', () => {
  it('curves point back along the facing sides', () => {
    const angles = arrowAngles({
      bodyType: 'curve',
      normals: { source: v(1, 0), target: v(-1, 0) },
      headPos: { source: v(0, 0), target: v(1, 1) },
    });

    expect(angles.source).toBeCloseTo(Math.PI);
    expect(angles.target).toBeCloseTo(Math.PI + Math.PI);
  });

  it('lines point along the line, the source head the opposite way', () => {
    const angles = arrowAngles({
      bodyType: 'line',
      normals: { source: v(1, 0), target: v(-1, 0) },
      headPos: { source: v(0, 0), target: v(0, 10) },
    });

    expect(angles.target).toBeCloseTo(Math.PI / 2);
    expect(angles.source).toBeCloseTo(Math.PI / 2 + Math.PI);
  });
});

describe('arrowCurveControls', () => {
  it('bends out of each end along the way it leaves', () => {
    const controls = arrowCurveControls({
      normals: { source: v(1, 0), target: v(-1, 0) },
      headPos: { source: v(0, 0), target: v(200, 0) },
    });

    expect(controls.source).toEqual(v(100, 0));
    expect(controls.target).toEqual(v(100, 0));
  });

  it('gives numbers when both heads are on the same spot', () => {
    const controls = arrowCurveControls({
      normals: { source: v(1, 0), target: v(0, 0) },
      headPos: { source: v(3, 4), target: v(3, 4) },
    });

    for (const point of [controls.source, controls.target]) {
      expect(Number.isFinite(point.x)).toBe(true);
      expect(Number.isFinite(point.y)).toBe(true);
    }
  });
});
