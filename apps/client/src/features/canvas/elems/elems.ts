import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'arrows' | 'notes' | 'root'>;

export class PageElems {
  readonly page: PageDeps;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
  }

  setup() {
    this.page.notes.createAndObserveIds(this.page.root.react.collab.noteIds);
    this.page.notes.observeMap();

    this.page.arrows.createAndObserveIds(this.page.root.react.collab.arrowIds);
    this.page.arrows.observeMap();
  }
}
