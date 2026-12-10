import type { Rect } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';

/** The room left around what is framed, less on a small canvas. */
const MARGIN = 60;

/**
 * The camera that frames `content` (world) in the part of a canvas of
 * `viewSize` (screen) that nothing floats over: all of it but a band of
 * `coveredTop` at the top. With nothing to frame, the world's origin goes to
 * the middle of that part.
 *
 * Only the camera makes up for the band: `pos` is still the world point in the
 * middle of the whole canvas, as everything that maps world to screen expects.
 */
export function fitCamera(input: {
  viewSize: Vec2;
  coveredTop: number;
  content?: Rect;
}): { pos: Vec2; zoom: number } {
  const { viewSize, content } = input;

  // A canvas with nothing left below the band is framed as a whole
  const coveredTop = input.coveredTop < viewSize.y ? input.coveredTop : 0;

  const free = new Vec2(viewSize.x, viewSize.y - coveredTop);

  const zoom =
    content == null
      ? 1
      : Math.min(
          (free.x - 2 * Math.min(MARGIN, free.x / 4)) / content.size.x,
          (free.y - 2 * Math.min(MARGIN, free.y / 4)) / content.size.y,
          1,
        );

  const center = content?.center ?? new Vec2();

  return {
    pos: new Vec2(center.x, center.y - coveredTop / 2 / zoom),
    zoom,
  };
}
