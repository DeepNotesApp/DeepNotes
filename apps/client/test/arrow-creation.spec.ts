import { Vec2 } from '@stdlib/misc';
import { describe, expect, it, vi } from 'vitest';

import type { PageArrow } from '../src/features/canvas/arrows/arrow';
import { PageArrowCreation } from '../src/features/canvas/arrows/arrow-creation';
import type { PageNote } from '../src/features/canvas/notes/note';
import type { PageRegion } from '../src/features/canvas/regions/region';

function setup(created: PageNote | undefined, looseEndpoint = 'target') {
  const page = {
    creation: { create: vi.fn(async () => created) },
    selection: { set: vi.fn() },
  };

  const creation = new PageArrowCreation({
    page: page as any,
    env: {} as any,
    defaults: {} as any,
    createArrow: () =>
      ({ react: { collab: {}, looseEndpoint } }) as unknown as PageArrow,
  });

  const finish = vi
    .spyOn(creation, 'finish')
    .mockReturnValue(undefined as never);

  return { page, creation, finish };
}

const region = { id: 'region' } as PageRegion;

describe('ending an arrow on a new note', () => {
  it('gives up the arrow being made, makes the note where asked, ends the arrow on it and selects it', async () => {
    const note = { id: 'new' } as PageNote;
    const { page, creation, finish } = setup(note);

    await creation.finishInNewNote({ region, worldPos: new Vec2(5, 6) });

    expect(creation.active).toBe(false);
    expect(page.creation.create).toHaveBeenCalledWith({
      region,
      worldPos: new Vec2(5, 6),
    });
    expect(finish).toHaveBeenCalledWith({ note, anchor: null });
    expect(page.selection.set).toHaveBeenCalledWith(note);
  });

  it('leaves the arrow unfinished if no note could be made', async () => {
    const { page, creation, finish } = setup(undefined);

    await creation.finishInNewNote({ region, worldPos: new Vec2() });

    expect(creation.active).toBe(false);
    expect(finish).not.toHaveBeenCalled();
    expect(page.selection.set).not.toHaveBeenCalled();
  });

  it('cancel stops the arrow being made', () => {
    const { creation } = setup(undefined);

    creation.cancel();

    expect(creation.active).toBe(false);
  });
});

describe('aiming the loose end at a note', () => {
  const note = (id: string) => ({ id }) as PageNote;

  it('attaches the loose end to the zone the pointer is over, and lets go when it leaves', () => {
    const { creation } = setup(undefined, 'target');
    const zone = { note: note('n1'), anchor: { x: 0.5, y: 0 } };
    const collab = creation.fakeArrow.react.collab as any;

    creation.aim(zone);

    expect(collab.target).toBe('n1');
    expect(collab.targetAnchor).toEqual({ x: 0.5, y: 0 });

    creation.release(zone);

    expect(collab.target).toBe('');
    expect(collab.targetAnchor).toBeNull();
  });

  it('uses the end that is loose', () => {
    const { creation } = setup(undefined, 'source');

    creation.aim({ note: note('n1'), anchor: null });

    expect((creation.fakeArrow.react.collab as any).source).toBe('n1');
  });

  it('a zone the pointer already left does not undo the one it entered', () => {
    const { creation } = setup(undefined, 'target');
    const first = { note: note('a'), anchor: null };
    const second = { note: note('b'), anchor: null };
    const collab = creation.fakeArrow.react.collab as any;

    creation.aim(first);
    creation.aim(second);
    creation.release(first);

    expect(collab.target).toBe('b');
  });

  it('does nothing while no arrow is being made', () => {
    const { creation } = setup(undefined, null as never);

    expect(() => creation.aim({ note: note('a'), anchor: null })).not.toThrow();
    expect(creation.fakeArrow.react.collab).toEqual({});
  });
});
