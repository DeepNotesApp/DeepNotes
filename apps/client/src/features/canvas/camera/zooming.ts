import { hasVertScrollbar } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import { isCtrlDown } from 'src/shared/utils/misc';

import type { Page } from '../page';
import type { IRegionElemsOutput } from '../regions/region';
import { fitCamera } from './fit';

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

  /**
   * Frames the selection, or else everything on the page, in what the controls
   * floating over the canvas leave free.
   */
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

    const { pos, zoom } = fitCamera({
      viewSize: this.page.rects.fromDisplay().size,
      coveredTop: this.page.rects.coveredTop(),
      content: this.page.regions.getWorldRect(regionElems),
    });

    this.page.camera.pos = pos;
    this.page.camera.zoom = zoom;

    this.page.display.fix();
  }
}
