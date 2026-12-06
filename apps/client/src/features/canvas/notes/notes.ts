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

  fromId(
    noteId: string | null | undefined,
    regionId?: string | null,
  ): PageNote | null {
    const note = noteId == null ? undefined : this.react.map[noteId];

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

  createAndObserveChildren(noteId: string): void {
    let note = this.fromId(noteId);

    if (note == null) {
      if (this.react.collab[noteId] == null || this.react.map[noteId] != null) {
        return;
      }

      note = this._createNote({ id: noteId });

      this.react.map[note.id] = note;

      this.createAndObserveIds(note.react.collab.noteIds);
      this.page.arrows.createAndObserveIds(note.react.collab.arrowIds);
    } else {
      this._onReinserted(note);
    }
  }
  createAndObserveIds(noteIds: string[]) {
    for (const noteId of noteIds) {
      this.createAndObserveChildren(noteId);
    }

    (getYjsValue(noteIds) as Y.Array<string>).observe((event) => {
      for (const delta of event.changes.delta) {
        if (delta.insert != null) {
          for (const noteId of delta.insert) {
            this.createAndObserveChildren(noteId);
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
