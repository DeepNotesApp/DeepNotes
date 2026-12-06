import type { Page } from '../page';
import type { Alignment } from './alignment';
import { alignmentAxis, alignmentOffsets } from './alignment';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'collab' | 'selection'>;

export class NoteAligning {
  readonly page: PageDeps;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
  }

  align(alignment: Alignment) {
    this.page.collab.doc.transact(() => {
      const notes = this.page.selection.notes;
      const axis = alignmentAxis(alignment);

      const offsets = alignmentOffsets(
        notes.map((note) => note.react.relativeRect),
        alignment,
      );

      notes.forEach((note, index) => {
        note.react.collab.pos[axis] += offsets[index];
      });
    });
  }

  alignLeft() {
    this.align('left');
  }
  alignRight() {
    this.align('right');
  }
  alignTop() {
    this.align('top');
  }
  alignBottom() {
    this.align('bottom');
  }
  alignCenterHorizontal() {
    this.align('centerHorizontal');
  }
  alignCenterVertical() {
    this.align('centerVertical');
  }
}
