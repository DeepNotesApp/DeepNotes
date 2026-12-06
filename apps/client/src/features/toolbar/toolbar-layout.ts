// Which toolbar buttons fit in a given width. Pure, so it is unit tested
// (test/toolbar-layout.spec.ts); the component only measures and renders.

export const BUTTON_WIDTH = 32;
export const DIVIDER_WIDTH = 15;

/** A group is a list of subgroups, a subgroup a list of buttons */
export type ToolbarShape = { subgroups: unknown[][] }[];

/** How many subgroups of each group are shown as buttons, the rest go in a menu */
export type ToolbarStructure = number[];

export function calculateToolbarWidth(
  groups: ToolbarShape,
  structure: ToolbarStructure,
): number {
  let width = 0;

  for (let groupIndex = 0; groupIndex < structure.length; ++groupIndex) {
    if (groupIndex > 0) {
      width += DIVIDER_WIDTH;
    }

    for (
      let subgroupIndex = 0;
      subgroupIndex < structure[groupIndex];
      ++subgroupIndex
    ) {
      if (subgroupIndex > 0) {
        width += DIVIDER_WIDTH;
      }

      width +=
        groups[groupIndex].subgroups[subgroupIndex].length * BUTTON_WIDTH;
    }

    // The button that opens the menu with what does not fit
    if (structure[groupIndex] < groups[groupIndex].subgroups.length) {
      if (structure[groupIndex] > 0) {
        width += DIVIDER_WIDTH;
      }

      width += BUTTON_WIDTH;
    }
  }

  return width;
}

export function computeToolbarStructure(
  groups: ToolbarShape,
  availableWidth: number,
): ToolbarStructure {
  const structure = groups.map(() => 0);

  for (let i = 0; i < structure.length; ++i) {
    for (let j = 1; j <= groups[i].subgroups.length; ++j) {
      structure[i] = j;

      if (calculateToolbarWidth(groups, structure) > availableWidth) {
        structure[i] = j - 1;

        return structure;
      }
    }
  }

  return structure;
}
