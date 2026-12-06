/**
 * The geometry behind the screenshot viewer, kept free of the DOM so it can be tested.
 *
 * The image is laid out at its natural size and moved with
 * `transform: translate(x, y) scale(scale)` from the top-left corner, so a point `p` of the
 * image (in image pixels) is on screen at `x + p * scale`. Every function takes the viewport
 * size, and returns views whose image can never be lost off screen.
 */

export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type View = { scale: number; x: number; y: number };

/** More than this many screen pixels per image pixel only shows blur. */
export const MAX_NATIVE_SCALE = 3;

export function fitScale(image: Size, viewport: Size): number {
  if (!image.width || !image.height || !viewport.width || !viewport.height)
    return 1;
  return Math.min(viewport.width / image.width, viewport.height / image.height);
}

export function scaleLimits(
  image: Size,
  viewport: Size,
): { min: number; max: number } {
  const min = fitScale(image, viewport);
  return { min, max: Math.max(MAX_NATIVE_SCALE, min) };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** One axis: smaller than the viewport means centred, larger means no gap at either edge. */
function clampAxis(
  position: number,
  content: number,
  viewport: number,
): number {
  if (content <= viewport) return (viewport - content) / 2;
  return clamp(position, viewport - content, 0);
}

export function clampView(view: View, image: Size, viewport: Size): View {
  const { min, max } = scaleLimits(image, viewport);
  const scale = clamp(view.scale, min, max);
  return {
    scale,
    x: clampAxis(view.x, image.width * scale, viewport.width),
    y: clampAxis(view.y, image.height * scale, viewport.height),
  };
}

/** The image at `scale`, centred (what the viewer opens with). */
export function centeredView(scale: number, image: Size, viewport: Size): View {
  // Start from the centred position, not from 0: clamping an oversized image from 0 would
  // snap it to the top-left corner.
  return clampView(
    {
      scale,
      x: (viewport.width - image.width * scale) / 2,
      y: (viewport.height - image.height * scale) / 2,
    },
    image,
    viewport,
  );
}

/** Change the scale while the image point under `anchor` stays under it. */
export function zoomAt(
  view: View,
  nextScale: number,
  anchor: Point,
  image: Size,
  viewport: Size,
) {
  const { min, max } = scaleLimits(image, viewport);
  const scale = clamp(nextScale, min, max);
  const ratio = scale / view.scale;
  return clampView(
    {
      scale,
      x: anchor.x - (anchor.x - view.x) * ratio,
      y: anchor.y - (anchor.y - view.y) * ratio,
    },
    image,
    viewport,
  );
}

/** Zoom factor for a wheel event. A trackpad pinch arrives as ctrl+wheel with tiny deltas. */
export function wheelFactor(e: {
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
}): number {
  const pixels =
    e.deltaMode === 1
      ? e.deltaY * 16
      : e.deltaMode === 2
      ? e.deltaY * 400
      : e.deltaY;
  const sensitivity = e.ctrlKey ? 0.01 : 0.0015;
  return clamp(Math.exp(-pixels * sensitivity), 0.5, 2);
}

/**
 * A drag or pinch. Whenever a finger is added or lifted the gesture starts again from the
 * current view, so the image never jumps; while it runs, the point of the image that was under
 * the fingers' midpoint stays under it, which gives pan and zoom together.
 */
export type Gesture = {
  view: View;
  mid: Point;
  distance: number;
  count: 1 | 2;
};

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function startGesture(view: View, points: Point[]): Gesture | null {
  if (points.length === 0) return null;
  if (points.length === 1)
    return { view, mid: points[0], distance: 0, count: 1 };
  const [a, b] = points;
  return {
    view,
    mid: midpoint(a, b),
    distance: Math.hypot(a.x - b.x, a.y - b.y),
    count: 2,
  };
}

/** `points` are the same fingers, in the same order, as given to `startGesture`. */
export function moveGesture(
  g: Gesture,
  points: Point[],
  image: Size,
  viewport: Size,
): View {
  if (g.count === 1 || points.length < 2) {
    const p = points[0] ?? g.mid;
    return clampView(
      {
        scale: g.view.scale,
        x: g.view.x + p.x - g.mid.x,
        y: g.view.y + p.y - g.mid.y,
      },
      image,
      viewport,
    );
  }
  const [a, b] = points;
  const mid = midpoint(a, b);
  const distance = Math.hypot(a.x - b.x, a.y - b.y);
  const { min, max } = scaleLimits(image, viewport);
  // Two fingers on the same spot (distance 0) must not divide by zero.
  const scale = clamp(
    g.view.scale * (g.distance > 0 ? distance / g.distance : 1),
    min,
    max,
  );
  const imageX = (g.mid.x - g.view.x) / g.view.scale;
  const imageY = (g.mid.y - g.view.y) / g.view.scale;
  return clampView(
    { scale, x: mid.x - imageX * scale, y: mid.y - imageY * scale },
    image,
    viewport,
  );
}
