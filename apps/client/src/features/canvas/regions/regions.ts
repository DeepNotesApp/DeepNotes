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

  fromId(regionId: string | null | undefined): PageRegion {
    const note = this.page.notes.fromId(regionId);

    if (note != null) {
      return note;
    } else {
      return this.root;
    }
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
