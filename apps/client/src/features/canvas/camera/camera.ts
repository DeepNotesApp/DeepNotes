import { minmax, Vec2 } from '@stdlib/misc';
import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import type { Page } from '../page';
import type { IRegionElemsOutput } from '../regions/region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  'fixDisplay' | 'react' | 'rects' | 'regions' | 'selection'
>;

export interface ICameraReact {
  pos: Vec2;

  zoom: number;

  handleScale: ComputedRef<number>;
}

export class PageCamera {
  readonly page: PageDeps;

  readonly react: UnwrapNestedRefs<ICameraReact>;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;

    this.react = reactive({
      pos: new Vec2(),

      zoom: 1,

      handleScale: computed(() => minmax(1 / this.react.zoom, 1, 3)),
    });
  }

  get pos() {
    return this.react.pos;
  }
  set pos(value: Vec2) {
    this.react.pos = value;
  }

  get zoom() {
    return this.react.zoom;
  }
  set zoom(value: number) {
    this.react.zoom = value;
  }

  /** How much to scale the handles so they stay easy to grab when zoomed out. */
  get handleScale() {
    return this.react.handleScale;
  }

  resetZoom() {
    this.react.zoom = 1;

    this.page.fixDisplay();
  }

  fitToScreen() {
    let regionElems: IRegionElemsOutput;

    if (
      this.page.selection.notes.length > 0 ||
      this.page.selection.arrows.length > 0
    ) {
      regionElems = this.page.selection.react;
    } else {
      regionElems = this.page.react;
    }

    const worldRect = this.page.regions.getWorldRect(regionElems);

    if (worldRect == null) {
      this.react.pos = new Vec2();
      this.resetZoom();
      return;
    }

    const displayRect = this.page.rects.fromDisplay();

    this.react.pos = worldRect.center;

    this.react.zoom = Math.min(
      (Math.min(60, displayRect.size.x / 4) - displayRect.size.x / 2) /
        (worldRect.topLeft.x - this.react.pos.x),
      (Math.min(60, displayRect.size.y / 4) - displayRect.size.y / 2) /
        (worldRect.topLeft.y - this.react.pos.y),
    );

    this.react.zoom = Math.min(this.react.zoom, 1);

    this.page.fixDisplay();
  }
}
