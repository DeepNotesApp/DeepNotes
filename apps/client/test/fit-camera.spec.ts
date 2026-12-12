import { Rect, Vec2 } from '@stdlib/misc';
import { describe, expect, it } from 'vitest';

import { fitCamera } from '../src/features/canvas/camera/fit';

const rect = (x1: number, y1: number, x2: number, y2: number) =>
  new Rect(new Vec2(x1, y1), new Vec2(x2, y2));

const viewSize = new Vec2(1000, 800);
const covered = { top: 48, bottom: 0 };

/** The gaps between the framed content and each side of the canvas, on screen. */
function gaps(content: Rect, view = viewSize, bands = covered) {
  const { pos, zoom } = fitCamera({
    viewSize: view,
    covered: bands,
    content,
  });
  const toScreen = (point: Vec2) =>
    new Vec2(
      view.x / 2 + (point.x - pos.x) * zoom,
      view.y / 2 + (point.y - pos.y) * zoom,
    );
  const topLeft = toScreen(content.topLeft);
  const bottomRight = toScreen(content.bottomRight);

  return {
    zoom,
    left: topLeft.x,
    right: view.x - bottomRight.x,
    belowCover: topLeft.y - bands.top,
    bottom: view.y - bands.bottom - bottomRight.y,
  };
}

describe('fitCamera', () => {
  it('centers small content in what is left below the cover, unzoomed', () => {
    const result = gaps(rect(300, 500, 500, 600));

    expect(result.zoom).toBe(1);
    expect(result.left).toBeCloseTo(result.right);
    expect(result.belowCover).toBeCloseTo(result.bottom);
  });

  it('leaves the same margin below the cover and above the bottom', () => {
    const result = gaps(rect(-100, -2000, 100, 2000));

    expect(result.zoom).toBeLessThan(1);
    expect(result.belowCover).toBeCloseTo(60);
    expect(result.bottom).toBeCloseTo(60);
    expect(result.left).toBeCloseTo(result.right);
  });

  it('leaves the same margin on both sides of wide content', () => {
    const result = gaps(rect(-3000, 0, 3000, 100));

    expect(result.left).toBeCloseTo(60);
    expect(result.right).toBeCloseTo(60);
    expect(result.belowCover).toBeCloseTo(result.bottom);
  });

  it('shrinks the margins on a small canvas', () => {
    const result = gaps(rect(0, 0, 100, 4000), new Vec2(400, 248));

    expect(result.belowCover).toBeCloseTo(50);
    expect(result.bottom).toBeCloseTo(50);
  });

  it('is the plain center when nothing covers the canvas', () => {
    const result = gaps(rect(0, 0, 100, 100), viewSize, { top: 0, bottom: 0 });

    expect(result.belowCover).toBeCloseTo(result.bottom);
  });

  it('keeps the same margin from the covers at both ends', () => {
    const bands = { top: 48, bottom: 52 };
    const result = gaps(rect(-100, -2000, 100, 2000), viewSize, bands);

    expect(result.belowCover).toBeCloseTo(60);
    expect(result.bottom).toBeCloseTo(60);
  });

  it('frames the whole canvas when the covers leave nothing of it', () => {
    const camera = fitCamera({
      viewSize: new Vec2(1000, 40),
      covered: { top: 24, bottom: 16 },
      content: rect(0, 0, 100, 100),
    });

    expect(camera.zoom).toBeCloseTo(0.2);
    expect(camera.pos).toEqual(new Vec2(50, 50));
  });

  it('does not zoom for content with no size', () => {
    const camera = fitCamera({
      viewSize,
      covered,
      content: rect(10, 20, 10, 20),
    });

    expect(camera.zoom).toBe(1);
    expect(camera.pos).toEqual(new Vec2(10, -4));
  });

  it('puts the origin in the middle below the cover for an empty page', () => {
    const camera = fitCamera({ viewSize, covered });

    expect(camera.zoom).toBe(1);
    expect(camera.pos).toEqual(new Vec2(0, -24));
  });
});
