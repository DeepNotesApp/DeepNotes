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
