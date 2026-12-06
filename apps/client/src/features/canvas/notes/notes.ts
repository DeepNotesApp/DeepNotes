import type { Y } from '@syncedstore/core';
import { getYjsValue } from '@syncedstore/core';
import { computed, reactive, shallowReactive } from 'vue';

import type { Page } from '../page';
import type { PageNote } from './note';

type NoteArgs = Omit<ConstructorParameters<typeof PageNote>[0], 'page' | 'env'>;

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'arrows' | 'collab'>;

import type { INoteCollabComplete } from './note-collab';

export class PageNotes {
  readonly page: PageDeps;

  private readonly _createNote: (args: NoteArgs) => PageNote;
  private readonly _onReinserted: (note: PageNote) => void;

  readonly react = reactive({
    map: shallowReactive({} as Record<string, PageNote>),

    collab: computed(() => this.page.collab.store.notes),
  });

  constructor(input: {
    page: PageDeps;
    createNote: (args: NoteArgs) => PageNote;
    /** A note that already existed was put in a region's list again (moved, undone). */
    onReinserted: (note: PageNote) => void;
  }) {
    this.page = input.page;
    this._createNote = input.createNote;
    this._onReinserted = input.onReinserted;
  }

  fromId(noteId: string | null, regionId?: string | null): PageNote | null {
    const note = this.react.map[noteId!];

    if (
      note != null &&
      (regionId === undefined || note.react.collab.regionId === regionId)
    ) {
      return note;
    } else {
      return null;
    }
  }
  fromIds(noteIds: string[], regionId?: string): PageNote[] {
    const noteIdsSet = new Set<string>();

    const notesArray = [];

    for (const noteId of noteIds) {
      if (noteIdsSet.has(noteId)) {
        continue;
      }

      noteIdsSet.add(noteId);

      const note = this.fromId(noteId, regionId);

      if (note != null) {
        notesArray.push(note);
      }
    }

    return notesArray;
  }

  createAndObserveChildren(noteId: string, index: number): void {
    let note = this.fromId(noteId);

    if (note == null) {
      if (this.react.collab[noteId] == null || this.react.map[noteId] != null) {
        return;
      }

      note = this._createNote({ id: noteId, index });

      this.react.map[note.id] = note;

      this.createAndObserveIds(note.react.collab.noteIds);
      this.page.arrows.createAndObserveIds(note.react.collab.arrowIds);
    } else {
      this._onReinserted(note);

      note.react.index = index;
    }
  }
  createAndObserveIds(noteIds: string[]) {
    for (let index = 0; index < noteIds.length; index++) {
      this.createAndObserveChildren(noteIds[index], index);
    }

    (getYjsValue(noteIds) as Y.Array<string>).observe((event) => {
      let index = 0;

      for (const delta of event.changes.delta) {
        if (delta.retain != null) {
          index += delta.retain;
        }

        if (delta.insert != null) {
          for (const noteId of delta.insert) {
            this.createAndObserveChildren(noteId, index);
          }
        }
      }
    });
  }

  observeMap() {
    (getYjsValue(this.react.collab) as Y.Map<INoteCollabComplete>).observe(
      (event) => {
        for (const [noteId, change] of event.changes.keys) {
          if (change.action === 'delete') {
            delete this.react.map[noteId];
          }
        }
      },
    );
  }
}
