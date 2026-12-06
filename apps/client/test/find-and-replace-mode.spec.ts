import { describe, expect, it } from 'vitest';

import { PageFindAndReplace } from '../src/features/canvas/elems/find-and-replace';

const make = () => new PageFindAndReplace({ page: {} as any });

describe('the find and replace panel modes', () => {
  it('opens in the mode asked for', () => {
    const find = make();

    find.toggleMode(false);

    expect([find.active, find.replacing]).toEqual([true, false]);

    const replace = make();

    replace.toggleMode(true);

    expect([replace.active, replace.replacing]).toEqual([true, true]);
  });

  it('asking for the mode it is already in closes it', () => {
    const find = make();

    find.toggleMode(false);
    find.toggleMode(false);

    expect(find.active).toBe(false);
  });

  it('asking for the other mode switches to it and stays open', () => {
    const panel = make();

    panel.toggleMode(false);
    panel.toggleMode(true);

    expect([panel.active, panel.replacing]).toEqual([true, true]);

    panel.toggleMode(false);

    expect([panel.active, panel.replacing]).toEqual([true, false]);
  });

  it('close closes it', () => {
    const panel = make();

    panel.toggleMode(true);
    panel.close();

    expect(panel.active).toBe(false);
  });
});
