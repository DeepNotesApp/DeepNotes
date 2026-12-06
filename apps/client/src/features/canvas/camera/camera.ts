import { minmax, Vec2 } from '@stdlib/misc';
import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'fixDisplay'>;

export interface ICameraReact {
  pos: Vec2;

  zoom: number;

  handleScale: ComputedRef<number>;
}

export class PageCamera {
  readonly page: PageDeps;

  private readonly react: UnwrapNestedRefs<ICameraReact>;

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
}
