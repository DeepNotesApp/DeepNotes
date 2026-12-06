import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'arrows' | 'notes' | 'react'>;

export class PageElems {
  readonly page: PageDeps;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
  }

  setup() {
    this.page.notes.createAndObserveIds(this.page.react.collab.noteIds);
    this.page.notes.observeMap();

    this.page.arrows.createAndObserveIds(this.page.react.collab.arrowIds);
    this.page.arrows.observeMap();
  }
}
