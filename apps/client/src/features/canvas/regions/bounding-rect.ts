import { Rect, Vec2 } from '@stdlib/misc';

/** The smallest rectangle that holds all of `rects`; none for no rects. */
export function boundingRect(rects: readonly Rect[]): Rect | undefined {
  if (rects.length === 0) {
    return undefined;
  }

  const bounds = new Rect(
    new Vec2(Infinity, Infinity),
    new Vec2(-Infinity, -Infinity),
  );

  for (const rect of rects) {
    bounds.topLeft.x = Math.min(bounds.topLeft.x, rect.topLeft.x);
    bounds.topLeft.y = Math.min(bounds.topLeft.y, rect.topLeft.y);
    bounds.bottomRight.x = Math.max(bounds.bottomRight.x, rect.bottomRight.x);
    bounds.bottomRight.y = Math.max(bounds.bottomRight.y, rect.bottomRight.y);
  }

  return isFinite(bounds.size.x) && isFinite(bounds.size.y)
    ? bounds
    : undefined;
}
