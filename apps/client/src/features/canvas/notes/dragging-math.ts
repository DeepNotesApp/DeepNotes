/** The arithmetic of dragging notes. Pure: `dragging.ts` supplies the inputs. */
import { Vec2 } from '@stdlib/misc';

/** Shift locks the drag to the axis the pointer has moved furthest along. */
export function lockToDominantAxis(diff: Vec2): Vec2 {
  return Math.abs(diff.x) < Math.abs(diff.y)
    ? new Vec2(0, diff.y)
    : new Vec2(diff.x, 0);
}

/** A position that is not a number (a broken pointer event) becomes 0. */
export function sanitizePos(pos: Vec2): Vec2 {
  return new Vec2(pos.x || 0, pos.y || 0);
}

/**
 * Where a note goes when it is dragged out of a list container: it keeps the
 * place it had on screen (`prevCenter`), shifted by how far the pointer was
 * from the dragged note's centre, and its anchor then decides the position.
 */
export function dragOutOfListPosition(input: {
  prevCenter: Vec2;
  /** Pointer position in the world, minus the dragged note's previous centre. */
  mouseOffset: Vec2;
  worldSize: Vec2;
  anchor: Vec2;
}): Vec2 {
  return input.prevCenter
    .add(input.mouseOffset)
    .add(input.worldSize.mul(input.anchor.subScalar(0.5)));
}
