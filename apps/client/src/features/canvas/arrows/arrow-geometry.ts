/**
 * The rules and geometry of an arrow between two notes, on plain data.
 * `PageArrow` reads its notes and calls these, so they run without a page.
 */
import type { IVec2 } from '@stdlib/misc';
import type { Rect } from '@stdlib/misc';
import { Line, Vec2 } from '@stdlib/misc';
import { getLineRectIntersection } from '@stdlib/misc';

/** Space between a note's border and the head of an arrow that ends at it. */
export const ARROW_OFFSET = 4;

const COORDS = ['x', 'y'] as const;

// Validity

/** What decides whether an arrow can be drawn. `undefined` = does not exist. */
export interface ArrowFacts {
  /** The arrow has data in the page (it may have been deleted). */
  exists: boolean;

  /** The arrow is being drawn with one end on the pointer. */
  looseEnd?: 'source' | 'target';

  source?: ArrowNoteFacts;
  target?: ArrowNoteFacts;

  /** The region (page or note) the arrow itself belongs to. */
  region: unknown;
}

export interface ArrowNoteFacts {
  id: string;
  loaded: boolean;
  visible: boolean;
  dragging: boolean;
  region: unknown;
  /** Notes inside the same island lay out together (see regions). */
  islandRoot: unknown;
}

export function isArrowValid(facts: ArrowFacts): boolean {
  if (!facts.exists) {
    return false;
  }

  if (facts.looseEnd === 'source') {
    return facts.target != null;
  } else if (facts.looseEnd === 'target') {
    return facts.source != null;
  }

  const { source, target } = facts;

  if (source == null || target == null) {
    return false;
  }

  if (!source.loaded || !target.loaded) {
    return false;
  }

  if (!source.visible || !target.visible) {
    return false;
  }

  // An arrow lives in the region of one of its ends
  if (facts.region !== source.region && facts.region !== target.region) {
    return false;
  }

  // Arrows across regions inside a scrolling (overflow) list are not drawn,
  // on purpose (maintainer's decision), so the island roots must match
  return source.islandRoot === target.islandRoot;
}

/** Whether both ends are on the same note: the arrow loops back to it. */
export function isArrowSelf(facts: ArrowFacts): boolean {
  return facts.source != null && facts.source.id === facts.target?.id;
}

/** Whether the arrow crosses between regions, or is being moved around. */
export function isArrowInterregional(
  facts: ArrowFacts & { valid: boolean },
): boolean {
  if (!facts.valid) {
    return false;
  }

  if (facts.looseEnd != null) {
    return true;
  }

  if (facts.source?.dragging || facts.target?.dragging) {
    return true;
  }

  return facts.source?.region !== facts.target?.region;
}

// Geometry

export interface ArrowEnds<T> {
  source: T;
  target: T;
}

/**
 * The direction each end of the arrow leaves its note in. A fixed anchor
 * decides by itself; otherwise the arrow picks, among the sides facing each
 * other, the pair of sides closest together.
 */
export function arrowNormals(input: {
  pos: ArrowEnds<Vec2>;
  halfSize: ArrowEnds<Vec2>;
  anchor: ArrowEnds<IVec2 | null>;
  /** Both ends are on the same note, so there is no direction to go by. */
  self?: boolean;
}): ArrowEnds<Vec2> {
  if (input.self) {
    return selfArrowNormals(input.anchor);
  }

  const direction = input.pos.target.sub(input.pos.source).sign();

  const options: ArrowEnds<Vec2>[] = [];

  for (let i = 0; i < (input.anchor.source != null ? 1 : 2); i++) {
    for (let j = 0; j < (input.anchor.target != null ? 1 : 2); j++) {
      options.push({
        source: new Vec2(
          input.anchor.source ?? {
            x: 0,
            y: 0,
            [COORDS[i]]: direction[COORDS[i]],
          },
        ),
        target: new Vec2(
          input.anchor.target ?? {
            x: 0,
            y: 0,
            [COORDS[j]]: direction[COORDS[j]] * -1,
          },
        ),
      });
    }
  }

  let minDistance = Infinity;
  let best = options[0];

  for (const option of options) {
    const distance = input.pos.source
      .add(option.source.mul(input.halfSize.source))
      .distSqr(input.pos.target.add(option.target.mul(input.halfSize.target)));

    if (distance < minDistance) {
      minDistance = distance;
      best = option;
    }
  }

  return best;
}

/**
 * An arrow from a note to itself leaves by one side and comes back by the
 * side next to it, so it loops around a corner. Without anchors that is out
 * of the right side and back into the top; an anchored end keeps its side and
 * the other end takes the side next to it.
 */
function selfArrowNormals(anchor: ArrowEnds<IVec2 | null>): ArrowEnds<Vec2> {
  // The side next to a side: right <-> top, left <-> bottom
  const adjacent = (side: IVec2) => new Vec2(0 - side.y, 0 - side.x);

  if (anchor.source != null && anchor.target != null) {
    return { source: new Vec2(anchor.source), target: new Vec2(anchor.target) };
  }

  if (anchor.source != null) {
    const source = new Vec2(anchor.source);

    return { source, target: adjacent(source) };
  }

  if (anchor.target != null) {
    const target = new Vec2(anchor.target);

    return { source: adjacent(target), target };
  }

  return { source: new Vec2(1, 0), target: new Vec2(0, -1) };
}

/** Where the head of one end sits, just outside its note. */
export function arrowHeadPos(input: {
  bodyType: string;
  /** This end's centre, and the other end's. */
  pos: Vec2;
  otherPos: Vec2;
  halfSize: Vec2;
  anchor: IVec2 | null;
  normal: Vec2;
  /** The note at this end (none when the end is on the pointer). */
  noteRect?: Rect;
}): Vec2 {
  if (input.bodyType === 'line') {
    if (input.noteRect == null) {
      return input.pos;
    }

    return (
      getLineRectIntersection(
        new Line(input.otherPos, input.pos),
        input.noteRect.grow(new Vec2(ARROW_OFFSET)),
      ) ?? input.pos
    );
  }

  return input.pos.add(
    input.halfSize
      .mul(input.anchor != null ? new Vec2(input.anchor) : input.normal)
      .grow(new Vec2(ARROW_OFFSET)),
  );
}

/** The angle each head points at. */
export function arrowAngles(input: {
  bodyType: string;
  normals: ArrowEnds<Vec2>;
  headPos: ArrowEnds<Vec2>;
}): ArrowEnds<number> {
  if (input.bodyType === 'line') {
    const target = input.headPos.target.sub(input.headPos.source).angle();

    return { source: target + Math.PI, target };
  }

  return {
    source: input.normals.source.angle() + Math.PI,
    target: input.normals.target.angle() + Math.PI,
  };
}
