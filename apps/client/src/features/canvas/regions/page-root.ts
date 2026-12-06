import { Vec2 } from '@stdlib/misc';
import type { PagesEnv } from 'src/features/pages/pages-env';
import type { UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import type { PageElem } from '../elems/elem';
import type { Page } from '../page';
import type { IPageRegion, IRegionReact, PageRegion } from './region';
import { getIslandRegions, getIslandRoot, indexById } from './region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'arrows' | 'collab' | 'id' | 'notes' | 'rects'>;

/** What this needs from the app around the page. */
type Env = Pick<PagesEnv, 'dom'>;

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
  private readonly env: Env;

  constructor(input: { page: PageDeps; env: Env }) {
    this.page = input.page;
    this.env = input.env;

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

      noteIndexes: computed(() => indexById(this.react.notes)),
      arrowIndexes: computed(() => indexById(this.react.arrows)),

      islandRoot: computed(() => getIslandRoot(this as PageRegion)),
      islandRegions: computed(() => getIslandRegions(this as PageRegion)),
    });
  }

  getContainerClientRect() {
    const pageElem = this.env.dom.query(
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
    const originElem = this.env.dom.query(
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
