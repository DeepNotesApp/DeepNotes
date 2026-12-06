import { Rect, Vec2 } from '@stdlib/misc';
import { describe, expect, it } from 'vitest';

import { alignmentOffsets } from '../src/code/pages/page/notes/alignment';
import {
  resizeOutcome,
  resizeRectToPointer,
  resizeSelectedNote,
} from '../src/code/pages/page/notes/resize-math';

const rect = (x1: number, y1: number, x2: number, y2: number) =>
  new Rect(new Vec2(x1, y1), new Vec2(x2, y2));
const pos = (rect: Rect) => [
  rect.topLeft.x,
  rect.topLeft.y,
  rect.bottomRight.x,
  rect.bottomRight.y,
];

describe('alignmentOffsets', () => {
  const rects = [rect(0, 0, 10, 10), rect(20, 5, 50, 15), rect(-5, 30, 5, 40)];

  it('lines the left and top edges up with the smallest one', () => {
    expect(alignmentOffsets(rects, 'left')).toEqual([-5, -25, 0]);
    expect(alignmentOffsets(rects, 'top')).toEqual([
      0,
      0 - 5 + 5 - 0 - 5 + 0,
      -30 + 0,
    ]);
  });

  it('lines the right and bottom edges up with the largest one', () => {
    expect(alignmentOffsets(rects, 'right')).toEqual([40, 0, 45]);
    expect(alignmentOffsets(rects, 'bottom')).toEqual([30, 25, 0]);
  });

  it('puts the centres on their average', () => {
    // Centres on x: 5, 35, 0 (mean 13.333…)
    const offsets = alignmentOffsets(rects, 'centerHorizontal');
    const mean = 40 / 3;

    expect(offsets[0]).toBeCloseTo(mean - 5);
    expect(offsets[1]).toBeCloseTo(mean - 35);
    expect(offsets[2]).toBeCloseTo(mean - 0);
    // Whatever the order of the notes, the moved centres coincide
    const centers = rects.map((r, i) => r.center.x + offsets[i]);
    expect(new Set(centers.map((c) => c.toFixed(9))).size).toBe(1);
  });

  it('leaves aligned notes alone, and copes with none', () => {
    const same = [rect(0, 0, 10, 10), rect(0, 20, 10, 30)];

    expect(alignmentOffsets(same, 'left')).toEqual([0, 0]);
    expect(alignmentOffsets([], 'left')).toEqual([]);
    expect(alignmentOffsets([rect(3, 4, 5, 6)], 'centerVertical')).toEqual([0]);
  });

  it('is idempotent: aligning twice moves nothing the second time', () => {
    const moved = rects.map((r, i) => {
      const dx = alignmentOffsets(rects, 'right')[i];
      return rect(
        r.topLeft.x + dx,
        r.topLeft.y,
        r.bottomRight.x + dx,
        r.bottomRight.y,
      );
    });

    expect(alignmentOffsets(moved, 'right')).toEqual([0, 0, 0]);
  });
});

describe('resizeRectToPointer', () => {
  const start = rect(100, 100, 200, 160);

  it('moves only the dragged sides', () => {
    expect(
      pos(resizeRectToPointer(start, 'e', new Vec2(260, 999), false)),
    ).toEqual([100, 100, 260, 160]);
    expect(
      pos(resizeRectToPointer(start, 'w', new Vec2(80, 999), false)),
    ).toEqual([80, 100, 200, 160]);
    expect(
      pos(resizeRectToPointer(start, 's', new Vec2(999, 190), false)),
    ).toEqual([100, 100, 200, 190]);
    expect(
      pos(resizeRectToPointer(start, 'n', new Vec2(999, 90), false)),
    ).toEqual([100, 90, 200, 160]);
    expect(
      pos(resizeRectToPointer(start, 'se', new Vec2(230, 190), false)),
    ).toEqual([100, 100, 230, 190]);
    expect(
      pos(resizeRectToPointer(start, 'nw', new Vec2(90, 80), false)),
    ).toEqual([90, 80, 200, 160]);
  });

  it('does not modify the rectangle it starts from', () => {
    resizeRectToPointer(start, 'se', new Vec2(300, 300), true);

    expect(pos(start)).toEqual([100, 100, 200, 160]);
  });

  it('grows around the centre with Ctrl', () => {
    const grown = resizeRectToPointer(start, 'e', new Vec2(250, 0), true);

    expect(pos(grown)).toEqual([50, 100, 250, 160]);
    expect(grown.center.x).toBe(start.center.x);

    const corner = resizeRectToPointer(start, 'se', new Vec2(250, 200), true);

    expect(pos(corner)).toEqual([50, 60, 250, 200]);
  });

  it('puts the opposite side back when Ctrl is released', () => {
    const withCtrl = resizeRectToPointer(start, 'e', new Vec2(250, 0), true);
    const without = resizeRectToPointer(start, 'e', new Vec2(250, 0), false);

    expect(withCtrl.topLeft.x).toBe(50);
    expect(without.topLeft.x).toBe(100);
  });

  it('can be dragged past the opposite side (the size goes negative)', () => {
    // Callers decide what to do with it: the geometry stays consistent
    expect(resizeRectToPointer(start, 'e', new Vec2(40, 0), false).size.x).toBe(
      -60,
    );
  });
});

describe('resizeSelectedNote', () => {
  const active = {
    oldResizeRect: rect(0, 0, 100, 50),
    newResizeRect: rect(0, 0, 160, 50),
  };

  it('gives every note the same width change, and keeps its own height', () => {
    const other = {
      oldResizeRect: rect(300, 10, 350, 40),
      newResizeRect: rect(300, 10, 350, 40),
      oldWorldRect: rect(300, 10, 350, 40),
    };
    const result = resizeSelectedNote(active, other, 'e');

    expect(pos(result.newResizeRect)).toEqual([300, 10, 460, 40]);
    expect(pos(result.newWorldRect)).toEqual([300, 10, 410, 40]);
  });

  it('shifts every note by the same top-left change when dragging west', () => {
    const west = {
      oldResizeRect: rect(100, 0, 200, 50),
      newResizeRect: rect(70, 0, 200, 50),
    };
    const other = {
      oldResizeRect: rect(300, 10, 350, 40),
      newResizeRect: rect(300, 10, 350, 40),
      oldWorldRect: rect(300, 10, 350, 40),
    };
    const result = resizeSelectedNote(west, other, 'w');

    // Width +30, left edge -30: the right edge stays where it was
    expect(pos(result.newWorldRect)).toEqual([270, 10, 350, 40]);
  });

  it('applies the whole-note change to the world rect when only a section is resized', () => {
    const section = {
      oldResizeRect: rect(0, 20, 100, 60),
      newResizeRect: rect(0, 20, 100, 90),
      oldWorldRect: rect(0, 0, 100, 100),
    };
    const result = resizeSelectedNote(section, section, 's');

    expect(pos(result.newWorldRect)).toEqual([0, 0, 100, 130]);
  });
});

describe('resizeOutcome', () => {
  const base = {
    oldResizeRect: rect(0, 0, 100, 50),
    newResizeRect: rect(0, 0, 160, 50),
    oldWorldRect: rect(0, 0, 100, 50),
    newWorldRect: rect(0, 0, 160, 50),
  };

  it('stores only the dimensions that changed', () => {
    const result = resizeOutcome(base, new Vec2(0.5, 0.5), true);

    expect(result.width).toBe(160);
    expect(result.height).toBeUndefined();
  });

  it('does not store a height when no section was resized', () => {
    const tall = { ...base, newResizeRect: rect(0, 0, 100, 90) };

    expect(
      resizeOutcome(tall, new Vec2(0.5, 0.5), false).height,
    ).toBeUndefined();
    expect(resizeOutcome(tall, new Vec2(0.5, 0.5), true).height).toBe(90);
  });

  it('moves the position with the anchor, so the anchored point stays under it', () => {
    // Anchored at the centre: growing 60 to the right moves the centre by 30
    expect(resizeOutcome(base, new Vec2(0.5, 0.5), false).posDiff).toEqual(
      new Vec2(30, 0),
    );
    // Anchored at the left edge: it does not move
    expect(resizeOutcome(base, new Vec2(0, 0), false).posDiff).toEqual(
      new Vec2(0, 0),
    );
    // Anchored at the right edge: it moves by the whole growth
    expect(resizeOutcome(base, new Vec2(1, 0), false).posDiff).toEqual(
      new Vec2(60, 0),
    );
  });
});
