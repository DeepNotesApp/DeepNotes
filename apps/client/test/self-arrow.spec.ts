import { describe, expect, it } from 'vitest';

import { createRealPage } from './support/real-page';

describe('an arrow from a note to itself', () => {
  function setup() {
    const r = createRealPage();

    const result = r.page.serialization.deserialize(
      {
        root: { noteIdxs: [0], arrowIdxs: [0] },
        notes: [{}],
        arrows: [{ source: 0, target: 0 }],
      },
      r.page.root,
    );

    return { ...r, note: result.notes[0], arrow: result.arrows[0] };
  }

  it('is known as a self arrow, drawn as a loop', () => {
    const { arrow } = setup();

    expect(arrow.react.self).toBe(true);
    expect(arrow.react.bodyType).toBe('curve');
  });

  it('is a curve even when the arrow is set to a line', () => {
    const { arrow } = setup();

    arrow.react.collab.bodyType = 'line';

    expect(arrow.react.bodyType).toBe('curve');
  });

  it('goes away with its note, once', () => {
    const { page, note, arrow } = setup();

    page.selection.set(note);
    page.deleting.perform();

    expect(page.arrows.fromId(arrow.id)).toBeNull();
  });
});
