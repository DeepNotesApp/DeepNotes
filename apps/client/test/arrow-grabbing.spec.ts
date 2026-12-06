import { Vec2 } from '@stdlib/misc';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PageArrow } from '../src/features/canvas/arrows/arrow';
import type { ArrowGrabbingPage } from '../src/features/canvas/arrows/arrow-grabbing';
import { ArrowGrabbing } from '../src/features/canvas/arrows/arrow-grabbing';

const misc = vi.hoisted(() => ({
  options: undefined as any,
  closest: 0,
}));

vi.mock('@stdlib/misc', async (original) => ({
  ...(await original<object>()),
  listenPointerEvents: (_event: unknown, options: unknown) => {
    misc.options = options;

    return () => undefined;
  },
  getClosestPathPointPercent: () => misc.closest,
}));

/** `ArrowGrabbing` against the members it declares: no page, DOM or Yjs. */
function setup(
  options: {
    readOnly?: boolean;
    path?: boolean;
    origin?: Vec2 | undefined;
    interregional?: boolean;
  } = {},
) {
  const order: string[] = [];

  const page = {
    readOnly: options.readOnly ?? false,
    clickSelection: { perform: vi.fn(() => order.push('select')) },
    pos: { clientToWorld: (pos: Vec2) => pos },
    arrowCreation: { start: vi.fn(() => order.push('start')) },
  } as unknown as ArrowGrabbingPage;

  const own = vi.fn(() =>
    'origin' in options ? options.origin : new Vec2(10, 10),
  );
  const island = vi.fn(() => new Vec2(1000, 1000));

  const arrow = {
    id: 'arrow-1',
    react: {
      interregional: options.interregional ?? false,
      region: {
        getOriginWorldPos: own,
        react: { islandRoot: { getOriginWorldPos: island } },
      },
      sourceNote: { id: 'source' },
      targetNote: { id: 'target' },
    },
    delete: vi.fn(() => order.push('delete')),
  } as unknown as PageArrow;

  const query = vi.fn(() => (options.path === false ? null : {}));

  const grabbing = new ArrowGrabbing({
    page,
    env: { dom: { query } as any },
  });

  return { page, arrow, grabbing, order, query, own, island };
}

const event = { clientX: 30, clientY: 40 } as PointerEvent;

describe('grabbing an arrow', () => {
  beforeEach(() => {
    misc.options = undefined;
    misc.closest = 0;
  });

  it('selects it, even on a read-only page, and goes no further there', () => {
    const { grabbing, arrow, page } = setup({ readOnly: true });

    grabbing.grab(arrow, event);

    expect(page.clickSelection.perform).toHaveBeenCalledWith(arrow, event);
    expect(misc.options).toBeUndefined();
  });

  it('does nothing more if the arrow is not on screen, or has no origin', () => {
    const noPath = setup({ path: false });

    noPath.grabbing.grab(noPath.arrow, event);

    expect(misc.options).toBeUndefined();

    const noOrigin = setup({ origin: undefined });

    noOrigin.grabbing.grab(noOrigin.arrow, event);

    expect(misc.options).toBeUndefined();
  });

  it('asks the island root for the origin of an arrow between regions', () => {
    const { grabbing, arrow, own, island } = setup({ interregional: true });

    grabbing.grab(arrow, event);

    expect(island).toHaveBeenCalled();
    expect(own).not.toHaveBeenCalled();
  });

  it('picks up the source end when pressed near it: the arrow goes, a new one starts from the target', () => {
    const { grabbing, arrow, page, order } = setup();

    misc.closest = 0.2;
    grabbing.grab(arrow, event);

    // Nothing happens until the pointer has moved
    expect(page.arrowCreation.start).not.toHaveBeenCalled();
    expect(misc.options.dragStartDistance).toBe(5);

    misc.options.dragStart();

    expect(page.arrowCreation.start).toHaveBeenCalledWith({
      anchorNote: arrow.react.targetNote,
      looseEndpoint: 'source',
      baseArrow: arrow,
      event,
    });
    expect(order).toEqual(['select', 'start', 'delete']);
  });

  it('picks up the target end when pressed near it', () => {
    const { grabbing, arrow, page } = setup();

    misc.closest = 0.5;
    grabbing.grab(arrow, event);
    misc.options.dragStart();

    expect(page.arrowCreation.start).toHaveBeenCalledWith({
      anchorNote: arrow.react.sourceNote,
      looseEndpoint: 'target',
      baseArrow: arrow,
      event,
    });
    expect(arrow.delete).toHaveBeenCalledTimes(1);
  });
});
