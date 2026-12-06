import { Vec2 } from '@stdlib/misc';
import { describe, expect, it, vi } from 'vitest';

import type { PageArrow } from '../src/features/canvas/arrows/arrow';
import { PageArrowCreation } from '../src/features/canvas/arrows/arrow-creation';
import type { PageNote } from '../src/features/canvas/notes/note';
import type { PageRegion } from '../src/features/canvas/regions/region';

function setup(created: PageNote | undefined) {
  const page = {
    creation: { create: vi.fn(async () => created) },
    selection: { set: vi.fn() },
  };

  const creation = new PageArrowCreation({
    page: page as any,
    env: {} as any,
    createArrow: () => ({ react: { collab: {} } }) as unknown as PageArrow,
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
