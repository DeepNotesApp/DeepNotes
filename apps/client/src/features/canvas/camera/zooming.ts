import { hasVertScrollbar } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import { isCtrlDown } from 'src/shared/utils/misc';

import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'camera' | 'fixDisplay' | 'pos'>;

export class PageZooming {
  readonly page: PageDeps;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
  }

  perform(event: WheelEvent) {
    // Skip if already handled by a scrollbar

    if (isCtrlDown(event)) {
      event.preventDefault();

      const worldPos = this.page.pos.eventToWorld(event);

      const multiplier = event.deltaY > 0 ? 1 / 1.2 : 1.2;

      // Update camera zoom

      this.page.camera.zoom *= multiplier;

      // Update camera position

      this.page.camera.pos = worldPos.add(
        this.page.camera.pos.sub(worldPos).div(new Vec2(multiplier)),
      );

      this.page.fixDisplay();
    } else {
      let elem = event.target as HTMLElement | null;

      while (elem != null) {
        if (hasVertScrollbar(elem)) {
          return;
        }

        elem = elem.parentElement;
      }

      this.page.camera.pos = this.page.camera.pos.add(
        (event.shiftKey
          ? new Vec2(event.deltaY, event.deltaX)
          : new Vec2(event.deltaX, event.deltaY)
        ).divScalar(Math.pow(this.page.camera.zoom, 0.8) * 2),
      );
    }
  }
}
