import { describe, expect, it } from 'vitest';

import {
  BUTTON_WIDTH,
  calculateToolbarWidth,
  computeToolbarStructure,
  DIVIDER_WIDTH,
} from '../src/layouts/PagesLayout/MainToolbar/toolbar-layout';

// Two groups: [[a, b], [c]] and [[d], [e, f]]
const groups = [{ subgroups: [[1, 2], [3]] }, { subgroups: [[4], [5, 6]] }];

describe('toolbar width', () => {
  it('counts buttons and dividers', () => {
    // Everything shown: 3 + 3 buttons, a divider inside each group and one between
    expect(calculateToolbarWidth(groups, [2, 2])).toBe(
      6 * BUTTON_WIDTH + 3 * DIVIDER_WIDTH,
    );
  });

  it('adds one menu button for a group that is not fully shown', () => {
    // Group 0: 2 buttons, a divider, its menu button. Then a divider between
    // the groups and group 1's menu button (nothing of it shown, no divider before it)
    expect(calculateToolbarWidth(groups, [1, 0])).toBe(
      4 * BUTTON_WIDTH + 2 * DIVIDER_WIDTH,
    );
  });
});

describe('toolbar structure', () => {
  it('shows everything when there is room', () => {
    expect(computeToolbarStructure(groups, 10_000)).toEqual([2, 2]);
  });

  it('collapses into menus when there is no room', () => {
    expect(computeToolbarStructure(groups, 0)).toEqual([0, 0]);
  });

  it('never exceeds the available width', () => {
    for (let width = 0; width < 400; width += 7) {
      const structure = computeToolbarStructure(groups, width);

      // The smallest toolbar (two menu buttons and a divider) may not fit at all
      if (width >= calculateToolbarWidth(groups, [0, 0])) {
        expect(calculateToolbarWidth(groups, structure)).toBeLessThanOrEqual(
          width,
        );
      }
    }
  });

  it('fills groups from the first one', () => {
    const structure = computeToolbarStructure(groups, 100);

    for (let i = 1; i < structure.length; i++) {
      if (structure[i] > 0) {
        expect(structure[i - 1]).toBe(groups[i - 1].subgroups.length);
      }
    }
  });
});
