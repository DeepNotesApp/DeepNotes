import { Rect, Vec2 } from '@stdlib/misc';

import type { CanvasDom } from '../dom';

/** Where the page is drawn, on screen (client coordinates). */
export function getDisplayRect(dom: CanvasDom): Rect {
  const elem = dom.query('.display-page');

  if (elem == null) {
    throw 'No active display';
  }

  const domRect = elem.getBoundingClientRect();

  return new Rect(
    new Vec2(domRect.left, domRect.top),
    new Vec2(domRect.right, domRect.bottom),
  );
}

/** How much of the top and of the bottom of the display is not free to use. */
export interface ICoveredBands {
  top: number;
  bottom: number;
}

/**
 * What the controls floating over the display take from its top and bottom.
 * They say which edge they sit at, with the `data-covers-canvas` attribute
 * (`top` or `bottom`). One takes a band of the display only where it reaches
 * across its middle: off to a side, like the controls in the bottom corner of a
 * wide screen, it leaves what is centered alone.
 */
export function getCoveredBands(dom: CanvasDom): ICoveredBands {
  const display = getDisplayRect(dom);
  const middle = display.center.x;

  function depth(edge: keyof ICoveredBands) {
    return Math.max(
      0,
      ...dom
        .queryAll(`[data-covers-canvas="${edge}"]`)
        .map((elem) => elem.getBoundingClientRect())
        .filter((rect) => rect.left < middle && rect.right > middle)
        .map((rect) =>
          edge === 'top'
            ? rect.bottom - display.topLeft.y
            : display.bottomRight.y - rect.top,
        ),
    );
  }

  return { top: depth('top'), bottom: depth('bottom') };
}
