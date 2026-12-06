import type { PagesEnv } from 'src/features/pages/pages-env';
import { isCtrlDown } from 'src/shared/utils/misc';

import type { PageElem } from '../elems/elem';
import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  'activeElem' | 'activeRegion' | 'collab' | 'fixDisplay' | 'selection'
>;

/** What this needs from the app around the page. */
type Env = Pick<PagesEnv, 'isMobileAltKeyDown'>;

export class PageClickSelection {
  readonly page: PageDeps;
  readonly env: Env;

  constructor(input: { page: PageDeps; env: Env }) {
    this.page = input.page;
    this.env = input.env;
  }

  perform(elem: PageElem, event: PointerEvent) {
    this.page.collab.doc.transact(() => {
      // Container shift-selection

      if (
        elem.react.region.type === 'note' &&
        event.shiftKey &&
        this.page.activeElem.value?.type === 'note' &&
        elem?.type === 'note'
      ) {
        const fromIndex = this.page.activeElem.value.react.index;
        const toIndex = elem.react.index;

        const step = Math.sign(toIndex - fromIndex);

        for (let i = fromIndex; i !== toIndex; i += step) {
          this.page.selection.add(this.page.activeRegion.value.react.notes[i]);
        }
      }

      // Clear selection if not holding Ctrl or Shift
      // And the clicked element is not selected

      if (
        !isCtrlDown(event) &&
        !event.shiftKey &&
        !this.env.isMobileAltKeyDown() &&
        !elem.react.selected
      ) {
        this.page.selection.clear(elem.react.region);
      }

      // Remove element if selected and holding Ctrl
      // Else, just change the active element

      if (
        (isCtrlDown(event) || this.env.isMobileAltKeyDown()) &&
        elem.react.selected
      ) {
        this.page.selection.remove(elem);
      } else {
        this.page.selection.add(elem);
      }

      this.page.fixDisplay();
    });
  }
}
