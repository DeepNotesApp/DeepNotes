import { describe, expect, it } from 'vitest';
import {
  centeredView,
  clampView,
  fitScale,
  moveGesture,
  scaleLimits,
  startGesture,
  wheelFactor,
  zoomAt,
  type Point,
  type Size,
  type View,
} from '../src/features/canvas/zoom/zoom-math';

const image: Size = { width: 1440, height: 900 };
const phone: Size = { width: 390, height: 760 };
const desktop: Size = { width: 1920, height: 1000 };

/** Where the image point `p` ends up on screen. */
const onScreen = (v: View, p: Point): Point => ({
  x: v.x + p.x * v.scale,
  y: v.y + p.y * v.scale,
});
const near = (a: Point, b: Point) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};

describe('zoom limits', () => {
  it('fits the whole image, and never lets the scale go below that', () => {
    expect(fitScale(image, phone)).toBeCloseTo(390 / 1440);
    expect(fitScale(image, desktop)).toBeCloseTo(1000 / 900);
    const { min, max } = scaleLimits(image, phone);
    expect(min).toBeCloseTo(390 / 1440);
    expect(max).toBe(3);
  });

  it('does not divide by zero before the viewport is measured', () => {
    expect(fitScale(image, { width: 0, height: 0 })).toBe(1);
  });

  it('opens at fit, centred, on a phone too', () => {
    const v = centeredView(fitScale(image, phone), image, phone);
    expect(v.scale).toBeCloseTo(fitScale(image, phone));
    near(onScreen(v, { x: 720, y: 450 }), { x: 195, y: 380 });
  });
});

describe('clampView', () => {
  it('never leaves a gap at an edge once the image is larger than the screen', () => {
    const v = clampView({ scale: 1, x: 500, y: 500 }, image, phone);
    expect(v.x).toBe(0);
    expect(v.y).toBe(0); // 900 > 760
    const far = clampView({ scale: 1, x: -9999, y: -9999 }, image, phone);
    expect(far.x).toBe(390 - 1440);
    expect(far.y).toBe(760 - 900);
  });

  it('centres an axis on which the image is smaller than the screen', () => {
    // On a wide, tall screen the image at "fit" fills the width but not the height.
    const wide = { width: 3000, height: 2000 };
    const v = clampView({ scale: 1, x: 0, y: 0 }, image, wide);
    expect(v.scale).toBeCloseTo(3000 / 1440);
    expect(v.y).toBeCloseTo((2000 - 900 * v.scale) / 2);
    expect(v.y).toBeGreaterThan(0);
  });

  it('clamps the scale into its limits', () => {
    expect(clampView({ scale: 100, x: 0, y: 0 }, image, phone).scale).toBe(3);
    expect(
      clampView({ scale: 0.01, x: 0, y: 0 }, image, phone).scale,
    ).toBeCloseTo(390 / 1440);
  });
});

describe('zoomAt', () => {
  it('keeps the point under the anchor still', () => {
    const start = centeredView(1, image, phone);
    const anchor = { x: 120, y: 300 };
    const before = {
      x: (anchor.x - start.x) / start.scale,
      y: (anchor.y - start.y) / start.scale,
    };
    const next = zoomAt(start, 2, anchor, image, phone);
    expect(next.scale).toBe(2);
    near(onScreen(next, before), anchor);
  });

  it('cannot zoom past the limits', () => {
    const start = centeredView(1, image, phone);
    expect(zoomAt(start, 50, { x: 0, y: 0 }, image, phone).scale).toBe(3);
    expect(
      zoomAt(start, 0.0001, { x: 0, y: 0 }, image, phone).scale,
    ).toBeCloseTo(390 / 1440);
  });
});

describe('gestures', () => {
  const start = centeredView(1, image, phone);

  it('a one-finger drag moves the image by the finger, within bounds', () => {
    const from = { x: 200, y: 300 };
    const g = startGesture(start, [from])!;
    const moved = moveGesture(g, [{ x: 150, y: 300 }], image, phone);
    expect(moved.scale).toBe(1);
    expect(moved.x).toBeCloseTo(start.x - 50);
    const farAway = moveGesture(g, [{ x: -5000, y: 300 }], image, phone);
    expect(farAway.x).toBe(390 - 1440);
  });

  it('a pinch zooms around the fingers, keeping the point under their midpoint', () => {
    const a = { x: 150, y: 300 };
    const b = { x: 250, y: 300 };
    const g = startGesture(start, [a, b])!;
    const mid = { x: 200, y: 300 };
    const underMid = {
      x: (mid.x - start.x) / start.scale,
      y: (mid.y - start.y) / start.scale,
    };
    // Fingers spread to twice the distance, midpoint unchanged.
    const next = moveGesture(
      g,
      [
        { x: 100, y: 300 },
        { x: 300, y: 300 },
      ],
      image,
      phone,
    );
    expect(next.scale).toBeCloseTo(2);
    near(onScreen(next, underMid), mid);
  });

  it('a pinch that also moves pans at the same time', () => {
    const g = startGesture(start, [
      { x: 150, y: 300 },
      { x: 250, y: 300 },
    ])!;
    const next = moveGesture(
      g,
      [
        { x: 130, y: 300 },
        { x: 230, y: 300 },
      ],
      image,
      phone,
    );
    expect(next.scale).toBeCloseTo(1);
    expect(next.x).toBeCloseTo(start.x - 20);
  });

  it('survives two fingers on the same spot and a pinch past the limits', () => {
    const same = startGesture(start, [
      { x: 100, y: 100 },
      { x: 100, y: 100 },
    ])!;
    const v = moveGesture(
      same,
      [
        { x: 100, y: 100 },
        { x: 300, y: 100 },
      ],
      image,
      phone,
    );
    expect(Number.isFinite(v.scale) && Number.isFinite(v.x)).toBe(true);
    const g = startGesture(start, [
      { x: 190, y: 300 },
      { x: 200, y: 300 },
    ])!;
    expect(
      moveGesture(
        g,
        [
          { x: 0, y: 300 },
          { x: 390, y: 300 },
        ],
        image,
        phone,
      ).scale,
    ).toBe(3);
  });

  it('has no gesture without a finger down', () => {
    expect(startGesture(start, [])).toBeNull();
  });
});

describe('hit test and wheel', () => {
  it('zooms in on a wheel up and out on a wheel down, by a bounded factor', () => {
    const e = { deltaMode: 0, ctrlKey: false };
    expect(wheelFactor({ ...e, deltaY: -100 })).toBeGreaterThan(1);
    expect(wheelFactor({ ...e, deltaY: 100 })).toBeLessThan(1);
    expect(wheelFactor({ ...e, deltaY: 1e6 })).toBe(0.5);
    expect(wheelFactor({ ...e, deltaY: -1e6 })).toBe(2);
    // A trackpad pinch (ctrl + tiny deltas) is more sensitive than a mouse wheel notch.
    expect(
      wheelFactor({ deltaMode: 0, ctrlKey: true, deltaY: -5 }),
    ).toBeGreaterThan(wheelFactor({ ...e, deltaY: -5 }));
  });
});
