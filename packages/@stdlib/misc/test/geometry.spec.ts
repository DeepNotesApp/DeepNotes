import { describe, expect, it } from 'vitest';

import { getLineRectIntersection } from '../src/geometry';
import { Line } from '../src/line';
import { Rect } from '../src/rect';
import { Vec2 } from '../src/vec2';

const rect = new Rect(new Vec2(0, 0), new Vec2(10, 10));
const line = (x0: number, y0: number, x1: number, y1: number) =>
  new Line(new Vec2(x0, y0), new Vec2(x1, y1));

const at = (point: Vec2 | null) =>
  point == null
    ? null
    : [point.x, point.y].map((n) => Math.round(n * 1e9) / 1e9);

describe('where a line first meets a rectangle', () => {
  it('is the entry point, from every side', () => {
    expect(at(getLineRectIntersection(line(-5, 5, 5, 5), rect))).toEqual([
      0, 5,
    ]);
    expect(at(getLineRectIntersection(line(15, 5, 5, 5), rect))).toEqual([
      10, 5,
    ]);
    expect(at(getLineRectIntersection(line(5, -5, 5, 5), rect))).toEqual([
      5, 0,
    ]);
    expect(at(getLineRectIntersection(line(5, 15, 5, 5), rect))).toEqual([
      5, 10,
    ]);
  });

  it('works on a slant, and ends at the first edge it crosses', () => {
    // From the corner region: crosses the left edge at y = 2
    expect(at(getLineRectIntersection(line(-4, 0, 4, 4), rect))).toEqual([
      0, 2,
    ]);
  });

  it('is the line start when it begins inside', () => {
    expect(at(getLineRectIntersection(line(3, 3, 20, 3), rect))).toEqual([
      3, 3,
    ]);
  });

  it('is null for a line that misses it, whatever the direction', () => {
    expect(getLineRectIntersection(line(-5, -5, -1, 20), rect)).toBeNull();
    expect(getLineRectIntersection(line(-5, 20, 20, 20), rect)).toBeNull();
    // Parallel to an edge, and outside
    expect(getLineRectIntersection(line(-5, 11, 15, 11), rect)).toBeNull();
    expect(getLineRectIntersection(line(11, -5, 11, 15), rect)).toBeNull();
  });

  it('is null for a line that stops short', () => {
    expect(getLineRectIntersection(line(-10, 5, -1, 5), rect)).toBeNull();
  });

  it('does not depend on which way the line runs, up to its entry point', () => {
    const a = at(getLineRectIntersection(line(-5, 5, 15, 5), rect));
    const b = at(getLineRectIntersection(line(15, 5, -5, 5), rect));

    expect(a).toEqual([0, 5]);
    expect(b).toEqual([10, 5]);
  });
});

describe('Vec2', () => {
  it('builds from numbers, a point, or nothing', () => {
    expect(new Vec2()).toMatchObject({ x: 0, y: 0 });
    expect(new Vec2(3)).toMatchObject({ x: 3, y: 3 });
    expect(new Vec2(1, 2)).toMatchObject({ x: 1, y: 2 });
    expect(new Vec2({ x: 4, y: 5 })).toMatchObject({ x: 4, y: 5 });
  });

  it('does not change the vectors it works on', () => {
    const a = new Vec2(1, 2);

    a.add(new Vec2(1, 1));
    a.mulScalar(5);
    a.rotate(1);

    expect(a).toMatchObject({ x: 1, y: 2 });
  });

  it('measures', () => {
    expect(new Vec2(3, 4).length()).toBe(5);
    expect(new Vec2(0, 0).dist(new Vec2(3, 4))).toBe(5);
    expect(new Vec2(3, 4).normal()).toMatchObject({ x: 0.6, y: 0.8 });
    expect(new Vec2(1, 0).dot(new Vec2(0, 1))).toBe(0);
    expect(new Vec2(1, 0).cross(new Vec2(0, 1))).toBe(1);
  });

  it('rotates a quarter turn', () => {
    const rotated = new Vec2(1, 0).rotate(Math.PI / 2);

    expect(rotated.x).toBeCloseTo(0);
    expect(rotated.y).toBeCloseTo(1);
  });

  it('lerps', () => {
    expect(new Vec2(0, 0).lerp(new Vec2(10, 20), 0.5)).toMatchObject({
      x: 5,
      y: 10,
    });
  });

  it('has no normal for the zero vector: it is NaN, which callers must expect', () => {
    const normal = new Vec2(0, 0).normal();

    expect(Number.isNaN(normal.x)).toBe(true);
  });
});

describe('Rect', () => {
  it('gives size, center and corners', () => {
    const r = new Rect(new Vec2(2, 4), new Vec2(10, 12));

    expect(r.size).toMatchObject({ x: 8, y: 8 });
    expect(r.center).toMatchObject({ x: 6, y: 8 });
  });

  it('copies what it is built from', () => {
    const topLeft = new Vec2(1, 1);
    const r = new Rect(topLeft, new Vec2(5, 5));

    topLeft.x = 99;

    expect(r.topLeft.x).toBe(1);
  });

  it('contains points on its edge, and nothing outside', () => {
    expect(rect.containsVec2(new Vec2(0, 0))).toBe(true);
    expect(rect.containsVec2(new Vec2(10, 10))).toBe(true);
    expect(rect.containsVec2(new Vec2(10.001, 5))).toBe(false);
    expect(rect.containsVec2(new Vec2(-1, 5))).toBe(false);
  });

  it('knows when two rectangles touch, overlap or contain each other', () => {
    const touching = new Rect(new Vec2(10, 0), new Vec2(20, 10));
    const apart = new Rect(new Vec2(11, 0), new Vec2(20, 10));
    const inner = new Rect(new Vec2(2, 2), new Vec2(4, 4));

    expect(rect.intersectsRect(touching)).toBe(true);
    expect(rect.intersectsRect(apart)).toBe(false);
    expect(rect.containsRect(inner)).toBe(true);
    expect(inner.containsRect(rect)).toBe(false);
    expect(inner.inside(rect)).toBe(true);
    expect(rect.intersectsRect(inner)).toBe(true);
  });

  it('grows on every side', () => {
    const grown = rect.grow(new Vec2(2, 3));

    expect(grown.topLeft).toMatchObject({ x: -2, y: -3 });
    expect(grown.bottomRight).toMatchObject({ x: 12, y: 13 });
  });
});
