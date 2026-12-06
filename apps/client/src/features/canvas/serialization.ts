import { nanoid } from 'nanoid';
import type { PagesEnv } from 'src/features/pages/pages-env';
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProsemirrorJSON,
} from 'y-prosemirror';

import { makeSlim } from '../pages/slim';
import type { PageArrow } from './arrows/arrow';
import type { IArrowCollabInput } from './arrows/arrow-collab';
import { IArrowCollabDefault } from './arrows/arrow-collab';
import { IArrowCollab } from './arrows/arrow-collab';
import { roundTimeToMinutes } from './notes/date';
import type { PageNote } from './notes/note';
import type { INoteCollabPartial } from './notes/note-collab';
import { INoteCollab, INoteCollabDefault } from './notes/note-collab';
import type { Page } from './page';
import type {
  IRegionCollabOutput,
  IRegionElemsOutput,
  PageRegion,
} from './regions/region';
import { IRegionCollab } from './regions/region';
import type {
  ISerialArrowOutput,
  ISerialNoteOutput,
  ISerialObjectInput,
  ISerialObjectOutput,
  ISerialRegionOutput,
} from './serial-format';
import {
  ISerialArrow,
  ISerialArrowDefault,
  ISerialNote,
  ISerialNoteDefault,
  ISerialObject,
  validateSerialObject,
} from './serial-format';

export interface SerializationAux {
  serialObj: ISerialObjectOutput;

  noteMap: Map<string, number>;
  arrowMap: Map<string, number>;
}

export interface DeserializationAux {
  serialObj: ISerialObjectOutput;

  noteMap: Map<number, PageNote>;
}

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'arrows' | 'collab' | 'notes'>;

/** What this needs from the app around the page. */
type Env = Pick<PagesEnv, 'tiptap'>;

/** Turns the elements of one page to plain data and back. */
export class Serialization {
  readonly page: PageDeps;
  readonly env: Env;

  constructor(input: { page: PageDeps; env: Env }) {
    this.page = input.page;
    this.env = input.env;
  }

  serialize(input: IRegionElemsOutput): ISerialObjectOutput {
    const aux: SerializationAux = {
      serialObj: ISerialObject().parse({}),

      noteMap: new Map(),
      arrowMap: new Map(),
    };

    this._serializeRegionNotes(input, aux.serialObj.root, aux);
    this._serializeRegionArrows(input, aux);

    return aux.serialObj;
  }

  private _serializeRegionNotes(
    region: IRegionElemsOutput,
    serialRegion: ISerialRegionOutput,
    aux: SerializationAux,
  ) {
    for (const note of region.notes) {
      this._serializeNote(note, serialRegion, aux);
    }
  }
  private _serializeNote(
    note: PageNote,
    serialRegion: ISerialRegionOutput,
    aux: SerializationAux,
  ) {
    let noteIndex = aux.noteMap.get(note.id);

    if (noteIndex != null) {
      return noteIndex;
    }

    const serialNote = makeSlim(
      ISerialNote().parse({
        ...note.react.collab,

        head: {
          ...note.react.collab.head,

          value: yXmlFragmentToProsemirrorJSON(note.react.collab.head.value),
        },
        body: {
          ...note.react.collab.body,

          value: yXmlFragmentToProsemirrorJSON(note.react.collab.body.value),
        },

        regionIdxs: [],
      }),
      ISerialNoteDefault(),
    );

    noteIndex = aux.serialObj.notes.length;

    aux.serialObj.notes.push(serialNote);
    serialRegion.noteIdxs.push(noteIndex);
    aux.noteMap.set(note.id, noteIndex);

    this._serializeRegionNotes(note.react, serialNote, aux);
  }

  private _serializeRegionArrows(
    region: IRegionElemsOutput,
    aux: SerializationAux,
    note?: PageNote,
  ) {
    for (const arrow of [
      ...region.arrows,

      ...this.page.arrows.fromIds(Array.from(note?.incomingArrowIds ?? [])),
      ...this.page.arrows.fromIds(Array.from(note?.outgoingArrowIds ?? [])),
    ]) {
      this._serializeArrow(arrow, aux);
    }

    for (const note of region.notes) {
      this._serializeRegionArrows(note.react, aux, note);
    }
  }
  /**
   * An arrow stays in the region it lives in: inside a copied note when that
   * is where it was (an arrow between the notes of a container), and in the
   * region the copy is pasted into otherwise (an arrow between notes of the
   * page, which an arrow found through its note would wrongly put in the
   * note's own region, where it is not drawn unless the note is a container).
   */
  private _serializeArrow(arrow: PageArrow, aux: SerializationAux) {
    let arrowIndex = aux.arrowMap.get(arrow.id);

    if (arrowIndex != null) {
      return arrowIndex;
    }

    const sourceNoteIdx = aux.noteMap.get(arrow.react.collab.source);
    const targetNoteIdx = aux.noteMap.get(arrow.react.collab.target);

    if (sourceNoteIdx == null || targetNoteIdx == null) {
      return;
    }

    const serialArrow = makeSlim(
      ISerialArrow().parse({
        ...arrow.react.collab,

        source: sourceNoteIdx,
        target: targetNoteIdx,

        label: yXmlFragmentToProsemirrorJSON(arrow.react.collab.label),
      }),
      ISerialArrowDefault(),
    );

    arrowIndex = aux.serialObj.arrows.length;

    const { regionId } = arrow.react.collab;
    const regionNoteIdx =
      regionId != null ? aux.noteMap.get(regionId) : undefined;
    const serialRegion =
      regionNoteIdx != null
        ? aux.serialObj.notes[regionNoteIdx]
        : aux.serialObj.root;

    aux.serialObj.arrows.push(serialArrow);
    serialRegion.arrowIdxs.push(arrowIndex);
    aux.arrowMap.set(arrow.id, arrowIndex);
  }

  deserialize(
    serialObjInput: ISerialObjectInput,
    destRegion: PageRegion,
    destIndex?: number,
  ): IRegionElemsOutput {
    const serialObj = ISerialObject().parse(serialObjInput);

    validateSerialObject(serialObj);

    const noteMap = new Map<number, string>();

    const fakeRegionCollab = IRegionCollab().parse({
      nextZIndex: destRegion.react.nextZIndex,
    });

    this.page.collab.doc.transact(() => {
      this._deserializeRegionNotes(
        serialObj.root,
        serialObj,
        noteMap,
        destRegion.id,
        fakeRegionCollab,
      );

      this._deserializeRegionArrows(
        serialObj.root,
        serialObj,
        noteMap,
        destRegion.id,
        fakeRegionCollab,
      );

      destRegion.react.collab.noteIds.splice(
        destIndex ?? destRegion.react.collab.noteIds.length,
        0,
        ...fakeRegionCollab.noteIds,
      );

      destRegion.react.collab.arrowIds.push(...fakeRegionCollab.arrowIds);

      destRegion.react.nextZIndex = fakeRegionCollab.nextZIndex;
    });

    return {
      notes: this.page.notes.fromIds(fakeRegionCollab.noteIds, destRegion.id),
      arrows: this.page.arrows.fromIds(fakeRegionCollab.arrowIds),
    };
  }
  private _deserializeRegionNotes(
    serialRegion: ISerialRegionOutput,
    serialObj: ISerialObjectOutput,
    noteMap: Map<number, string>,
    destRegionId: string,
    destRegionCollab: IRegionCollabOutput,
  ) {
    for (const noteIndex of serialRegion.noteIdxs) {
      this._deserializeNote(
        serialObj.notes[noteIndex],
        noteIndex,
        serialObj,
        noteMap,
        destRegionId,
        destRegionCollab,
      );
    }
  }

  private _deserializeNote(
    serialNote: ISerialNoteOutput,
    noteIndex: number,
    serialObj: ISerialObjectOutput,
    noteMap: Map<number, string>,
    destRegionId: string,
    destRegionCollab: IRegionCollabOutput,
  ) {
    destRegionCollab.nextZIndex ??= 0;

    const noteCollab = makeSlim(
      INoteCollab().parse({
        ...serialNote,

        regionId: destRegionId,

        head: {
          ...serialNote.head,

          value: prosemirrorJSONToYXmlFragment(
            this.env.tiptap().schema,
            serialNote.head.value,
          ),
        },
        body: {
          ...serialNote.body,

          value: prosemirrorJSONToYXmlFragment(
            this.env.tiptap().schema,
            serialNote.body.value,
          ),
        },

        zIndex: destRegionCollab.nextZIndex++,
      } as INoteCollabPartial),
      INoteCollabDefault(),
    );

    noteCollab.createdAt = roundTimeToMinutes(Date.now());
    noteCollab.editedAt = null;
    noteCollab.movedAt = null;

    noteCollab.movable = true;

    const noteId = nanoid();

    noteMap.set(noteIndex, noteId);

    destRegionCollab.noteIds.push(noteId);

    this._deserializeRegionNotes(
      serialNote,
      serialObj,
      noteMap,
      noteId,
      noteCollab,
    );

    this.page.notes.react.collab[noteId] = noteCollab;
  }

  private _deserializeRegionArrows(
    serialRegion: ISerialRegionOutput,
    serialObj: ISerialObjectOutput,
    noteMap: Map<number, string>,
    destRegionId: string,
    destRegionCollab: IRegionCollabOutput,
  ) {
    for (const arrowIndex of serialRegion.arrowIdxs) {
      this._deserializeArrow(
        serialObj.arrows[arrowIndex],
        noteMap,
        destRegionId,
        destRegionCollab,
      );
    }

    for (const noteIndex of serialRegion.noteIdxs) {
      const noteId = noteMap.get(noteIndex);

      if (noteId == null) {
        throw new Error(
          `The pasted data refers to a missing note (${noteIndex})`,
        );
      }

      const noteCollab = this.page.notes.react.collab[noteId];

      this._deserializeRegionArrows(
        serialObj.notes[noteIndex],
        serialObj,
        noteMap,
        noteId,
        noteCollab,
      );
    }
  }
  private _deserializeArrow(
    serialArrow: ISerialArrowOutput,
    noteMap: Map<number, string>,
    destRegionId: string,
    destRegionCollab: IRegionCollabOutput,
  ) {
    // An end is the index of a copied note; anything else has no note here
    const copiedNoteId = (end: ISerialArrowOutput['source']) =>
      typeof end === 'number' ? noteMap.get(end) : undefined;

    const arrowCollab = makeSlim(
      IArrowCollab().parse({
        ...serialArrow,

        regionId: destRegionId,

        source: copiedNoteId(serialArrow.source),
        target: copiedNoteId(serialArrow.target),

        label: prosemirrorJSONToYXmlFragment(
          this.env.tiptap().schema,
          serialArrow.label,
        ),
      } as IArrowCollabInput),
      IArrowCollabDefault(),
    );

    arrowCollab.createdAt = roundTimeToMinutes(Date.now());
    arrowCollab.editedAt = null;

    const arrowId = nanoid();

    destRegionCollab.arrowIds.push(arrowId);

    this.page.arrows.react.collab[arrowId] = arrowCollab;
  }
}
