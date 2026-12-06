import { hasVertScrollbar } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import { isCtrlDown } from 'src/shared/utils/misc';

import type { Page } from '../page';
import type { IRegionElemsOutput } from '../regions/region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  'camera' | 'display' | 'pos' | 'rects' | 'regions' | 'root' | 'selection'
>;

export class PageZooming {
  readonly page: PageDeps;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
  }

  resetZoom() {
    this.page.camera.zoom = 1;

    this.page.display.fix();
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

      this.page.display.fix();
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

  /** Frames the selection, or else everything on the page. */
  fitToScreen() {
    let regionElems: IRegionElemsOutput;

    if (
      this.page.selection.notes.length > 0 ||
      this.page.selection.arrows.length > 0
    ) {
      regionElems = this.page.selection;
    } else {
      regionElems = this.page.root.react;
    }

    const worldRect = this.page.regions.getWorldRect(regionElems);

    if (worldRect == null) {
      this.page.camera.pos = new Vec2();
      this.resetZoom();
      return;
    }

    const displayRect = this.page.rects.fromDisplay();

    this.page.camera.pos = worldRect.center;

    this.page.camera.zoom = Math.min(
      (Math.min(60, displayRect.size.x / 4) - displayRect.size.x / 2) /
        (worldRect.topLeft.x - this.page.camera.pos.x),
      (Math.min(60, displayRect.size.y / 4) - displayRect.size.y / 2) /
        (worldRect.topLeft.y - this.page.camera.pos.y),
    );

    this.page.camera.zoom = Math.min(this.page.camera.zoom, 1);

    this.page.display.fix();
  }
}
