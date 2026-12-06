import { Vec2 } from '@stdlib/misc';
import { nextTick } from 'vue';

import type { Page } from '../page';
import { roundTimeToMinutes } from './date';
import type { PageNote } from './note';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'collab' | 'dragging' | 'selection'>;

export class NoteDropping {
  readonly page: PageDeps;

  constructor(args: { page: PageDeps }) {
    this.page = args.page;
  }

  async perform(parentNote: PageNote, dropIndex?: number) {
    this.page.dragging.finalRegionId = parentNote.id;

    this.page.collab.doc.transact(() => {
      const containerWorldPos = parentNote.getContainerWorldRect()?.topLeft;

      if (containerWorldPos == null) {
        return;
      }

      const date = roundTimeToMinutes(Date.now());

      for (const selectedNote of this.page.selection.notes) {
        const newPos = new Vec2(selectedNote.react.collab.pos).sub(
          containerWorldPos,
        );

        selectedNote.react.collab.pos.x = newPos.x;
        selectedNote.react.collab.pos.y = newPos.y;
      }

      if (
        this.page.dragging.finalRegionId !== this.page.dragging.initialRegionId
      ) {
        for (const selectedNote of this.page.selection.notes) {
          if (date !== this.page.collab.store.notes[selectedNote.id]?.movedAt) {
            this.page.collab.store.notes[selectedNote.id].movedAt = date;
          }
        }
      }
    });

    dropIndex ??= parentNote.react.notes.length;

    this.page.selection.moveToRegion(
      parentNote,
      parentNote.react.notes[dropIndex - 1]?.id,
    );

    this.page.dragging.cancel();

    await nextTick();

    const lastSelectedNote = this.page.selection.notes.at(-1)!;

    lastSelectedNote.scrollIntoView();
  }
}
