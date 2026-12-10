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

/**
 * How far down from the top of the display the controls floating over it reach.
 * They say so themselves, with the `data-covers-canvas-top` attribute.
 */
export function getCoveredTop(dom: CanvasDom): number {
  const top = getDisplayRect(dom).topLeft.y;

  return Math.max(
    0,
    ...dom
      .queryAll('[data-covers-canvas-top]')
      .map((elem) => elem.getBoundingClientRect().bottom - top),
  );
}
