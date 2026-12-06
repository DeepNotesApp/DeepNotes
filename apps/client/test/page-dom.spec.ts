import { describe, expect, it } from 'vitest';

import type { CanvasDom } from '../src/features/canvas/dom';
import { createRealPage } from './support/real-page';

/** A drawn page: elements by selector, each with where it is on screen. */
function drawn(rects: Record<string, [number, number, number, number]>) {
  const elem = (selector: string) => {
    const r = rects[selector];

    return r == null
      ? null
      : ({
          getBoundingClientRect: () =>
            ({ left: r[0], top: r[1], right: r[2], bottom: r[3] }) as DOMRect,
        } as unknown as HTMLElement);
  };

  return {
    query: (selector: string) => elem(selector),
    queryAll: (selector: string) => [elem(selector)].filter((e) => e != null),
  } as CanvasDom;
}

describe('where the page is drawn', () => {
  it('measures a note from its frame on screen', () => {
    const rects: Record<string, [number, number, number, number]> = {
      '.display-page': [0, 0, 800, 600],
    };
    const { page, addNotes } = createRealPage({ dom: drawn(rects) });
    const [note] = addNotes(1);

    rects[`#note-${note.id} .note-frame`] = [500, 350, 600, 450];

    const client = note.getClientRect('note-frame')!;

    expect(client.topLeft).toMatchObject({ x: 500, y: 350 });
    expect(client.size).toMatchObject({ x: 100, y: 100 });

    // The camera looks at the world's origin, which is the middle of the
    // display, at zoom 1: the frame is 100 right and 50 below it
    const world = note.getWorldRect('note-frame')!;

    expect(world.topLeft).toMatchObject({ x: 100, y: 50 });
    expect(world.size).toMatchObject({ x: 100, y: 100 });

    // Zoomed in, the same frame covers less of the world
    page.camera.zoom = 2;

    const zoomed = note.getWorldRect('note-frame')!;

    expect(zoomed.topLeft).toMatchObject({ x: 50, y: 25 });
    expect(zoomed.size).toMatchObject({ x: 50, y: 50 });
  });

  it('knows an arrow only by its hitbox on screen', () => {
    const rects: Record<string, [number, number, number, number]> = {
      '.display-page': [0, 0, 800, 600],
    };
    const { addConnectedNotes } = createRealPage({ dom: drawn(rects) });
    const { arrow } = addConnectedNotes();

    expect(arrow.getClientRect()).toBeUndefined();

    rects[`#arrow-${arrow.id} > .arrow-hitbox`] = [10, 20, 110, 70];

    expect(arrow.getClientRect()!.size).toMatchObject({ x: 100, y: 50 });
  });
});
