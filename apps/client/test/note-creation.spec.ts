import { Vec2 } from '@stdlib/misc';
import { describe, expect, it, vi } from 'vitest';

import { createRealPage } from './support/real-page';

/** A page that notes down what happens around the keyboard and the editing. */
function setup(options: { role?: string } = {}) {
  const { page } = createRealPage(options);
  const events: string[] = [];

  (page.creation.env as { holdKeyboard: () => () => void }).holdKeyboard =
    () => {
      events.push('hold');

      return () => events.push('release');
    };

  vi.spyOn(page.editing, 'start').mockImplementation(async (elem) => {
    const { x, y } = (elem.react.collab as { pos: Vec2 }).pos;

    events.push(`edit at ${x},${y}`);
  });

  const create = (edit?: boolean) =>
    page.creation.create({
      region: page.root,
      worldPos: new Vec2(10, 20),
      edit,
    });

  return { page, events, create };
}

describe('creating a note', () => {
  it('asks for the keyboard at once, and lets go after editing starts', async () => {
    const { events, create } = setup();

    const created = create();

    // Nothing awaited yet: iOS only listens during the tap itself
    expect(events).toEqual(['hold']);

    await created;

    // And the note is already in place when it gets the focus
    expect(events).toEqual(['hold', 'edit at 10,20', 'release']);
  });

  it('leaves the keyboard alone when the note is not to be edited', async () => {
    const { events, create } = setup();

    await create(false);

    expect(events).toEqual([]);
  });

  it('leaves the keyboard alone on a read-only page', async () => {
    const { events, create } = setup({ role: 'reader' });

    await create();

    expect(events).toEqual([]);
  });

  it('lets go of the keyboard when creating fails', async () => {
    const { page, events, create } = setup();

    vi.spyOn(page.serialization, 'deserialize').mockImplementation(() => {
      throw new Error('broken default note');
    });

    await expect(create()).rejects.toThrow('broken default note');

    expect(events).toEqual(['hold', 'release']);
  });
});
