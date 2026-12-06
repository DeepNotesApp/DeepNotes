import {
  arrowShade,
  arrowShades,
  colorNameToColorHex,
} from 'src/shared/utils/colors';
import type { ComputedRef } from 'vue';
import { computed } from 'vue';

import type { PageArrow } from './arrow';

/** How an arrow looks: the colour it is drawn in right now. */
export class ArrowStyle {
  /** The stroke: the arrow's colour, lighter or stronger while it is active or selected. */
  private readonly _stroke: ComputedRef<string>;

  constructor(arrow: PageArrow) {
    const shades = computed(() =>
      arrowShades(colorNameToColorHex('arrows', arrow.react.collab.color)),
    );

    this._stroke = computed(() =>
      arrowShade(shades.value, {
        active: arrow.react.active,
        selected: arrow.react.selected,
      }),
    );
  }

  get stroke() {
    return this._stroke.value;
  }
}
