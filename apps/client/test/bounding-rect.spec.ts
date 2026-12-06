import { Rect, Vec2 } from '@stdlib/misc';
import { describe, expect, it } from 'vitest';

import { boundingRect } from '../src/features/canvas/regions/bounding-rect';

const rect = (x1: number, y1: number, x2: number, y2: number) =>
  new Rect(new Vec2(x1, y1), new Vec2(x2, y2));

describe('boundingRect', () => {
  it('has nothing to give for nothing', () => {
    expect(boundingRect([])).toBeUndefined();
  });

  it('is the rect itself for one', () => {
    expect(boundingRect([rect(1, 2, 3, 4)])).toEqual(rect(1, 2, 3, 4));
  });

  it('holds all of them, wherever they are', () => {
    expect(
      boundingRect([
        rect(0, 0, 10, 10),
        rect(-5, 20, 3, 30),
        rect(8, -2, 40, 1),
      ]),
    ).toEqual(rect(-5, -2, 40, 30));
  });

  it('does not change the rects it is given', () => {
    const first = rect(0, 0, 10, 10);

    boundingRect([first, rect(-5, -5, 20, 20)]);

    expect(first).toEqual(rect(0, 0, 10, 10));
  });

  it('gives nothing when a rect is not finite', () => {
    expect(boundingRect([rect(0, 0, Infinity, 5)])).toBeUndefined();
    expect(boundingRect([rect(NaN, 0, 1, 1)])).toBeUndefined();
  });
});
