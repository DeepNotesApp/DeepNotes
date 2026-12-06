import { Vec2 } from '@stdlib/misc';
import type { UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import type { PageElem } from '../elems/elem';
import type { Page } from '../page';
import type { IPageRegion, IRegionReact, PageRegion } from './region';
import { getIslandRegions, getIslandRoot } from './region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  'app' | 'arrows' | 'collab' | 'id' | 'notes' | 'rects'
>;

/**
 * The region at the top of a page: the notes and arrows that belong to the
 * page itself. A note that holds others is a region too; the page is not one,
 * it only has this.
 */
export class PageRoot implements IPageRegion {
  readonly type = 'page';

  readonly id: string;

  readonly react: UnwrapNestedRefs<IRegionReact>;

  private readonly page: PageDeps;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;

    this.id = input.page.id;

    this.react = reactive({
      collab: computed(() => this.page.collab.store.page),

      _nextZIndex: 0,
      nextZIndex: computed({
        get: () =>
          Math.max(this.react.collab.nextZIndex, this.react._nextZIndex),
        set: (value) => {
          value ||= 0;

          this.react.collab.nextZIndex = value;
          this.react._nextZIndex = value;
        },
      }),

      notes: computed(() => this.page.notes.fromIds(this.react.collab.noteIds)),
      arrows: computed(() =>
        this.page.arrows.fromIds(this.react.collab.arrowIds),
      ),

      elems: computed(() =>
        (this.react.notes as PageElem[]).concat(this.react.arrows),
      ),

      islandRoot: computed(() => getIslandRoot(this as PageRegion)),
      islandRegions: computed(() => getIslandRegions(this as PageRegion)),
    });
  }

  getContainerClientRect() {
    const pageElem = this.page.app.env.dom.query(
      `.display-page[data-page-id="${this.id}"]`,
    );

    if (pageElem == null) {
      return;
    }

    return this.page.rects.fromDOM(pageElem.getBoundingClientRect());
  }
  getContainerWorldRect() {
    const containerClientRect = this.getContainerClientRect();

    if (containerClientRect == null) {
      return;
    }

    return this.page.rects.clientToWorld(containerClientRect);
  }

  getOriginClientPos() {
    const originElem = this.page.app.env.dom.query(
      `.display-page[data-page-id="${this.id}"] .dom-viewbox`,
    );

    if (originElem == null) {
      return;
    }

    return this.page.rects.fromDOM(originElem.getBoundingClientRect()).topLeft;
  }
  getOriginWorldPos() {
    return new Vec2();
  }
}
