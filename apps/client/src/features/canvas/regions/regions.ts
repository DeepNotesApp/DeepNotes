import type { Rect } from '@stdlib/misc';

import type { Page } from '../page';
import { boundingRect } from './bounding-rect';
import type { IRegionElemsOutput, PageRegion } from './region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'notes'>;

export class PageRegions {
  readonly page: PageDeps;

  /** The page, as the region at the top of the tree. */
  readonly root: PageRegion;

  constructor(input: { page: PageDeps; root: PageRegion }) {
    this.page = input.page;
    this.root = input.root;
  }

  /** The note with this id, or the page: what is not a note is the page's own. */
  fromId(regionId: string): PageRegion {
    return this.page.notes.fromId(regionId) ?? this.root;
  }

  /** Same, for an element that may not have a region (yet): the page's. */
  fromIdOrRoot(regionId: string | null | undefined): PageRegion {
    return regionId == null ? this.root : this.fromId(regionId);
  }

  /** The box around the elements, as drawn now (those not drawn are left out). */
  getWorldRect(regionElems: IRegionElemsOutput) {
    return boundingRect(
      [
        ...regionElems.notes.map((note) => note.getWorldRect('note-frame')),
        ...regionElems.arrows.map((arrow) => arrow.getWorldRect()),
      ].filter((rect): rect is Rect => rect != null),
    );
  }
}
