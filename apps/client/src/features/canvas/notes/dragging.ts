import { listenPointerEvents } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import { refProp, watchUntilTrue } from '@stdlib/vue';
import type { Y } from '@syncedstore/core';
import { isCtrlDown } from 'src/shared/utils/misc';
import type { UnwrapRef } from 'vue';
import { nextTick } from 'vue';

import type { PagePanning } from '../camera/panning';
import type { IAppCollabStore } from '../collab/collab';
import type { PageRegions } from '../regions/regions';
import type { PageActiveElem } from '../selection/active-elem';
import type { PageActiveRegion } from '../selection/active-region';
import type { PageSelection } from '../selection/selection';
import type { PagePos } from '../space/pos';
import type { PageSizes } from '../space/sizes';
import type { NoteCloning } from './cloning';
import { roundTimeToMinutes } from './date';
import {
  dragOutOfListPosition,
  lockToDominantAxis,
  sanitizePos,
} from './dragging-math';
import type { PageNote } from './note';

/**
 * What dragging needs from the page, down to the members it calls: a spec can
 * pass a handful of fakes, and `Page` satisfies it as it is.
 */
export interface DraggingPage {
  readonly id: string;
  readonly readOnly: boolean;
  readonly activeElem: Pick<PageActiveElem, 'value'>;
  readonly activeRegion: Pick<PageActiveRegion, 'value'>;
  readonly cloning: Pick<NoteCloning, 'perform'>;
  readonly collab: {
    readonly doc: Pick<Y.Doc, 'transact'>;
    readonly store: Pick<IAppCollabStore, 'notes'>;
  };
  readonly panning: Pick<PagePanning, 'start'>;
  readonly pos: Pick<PagePos, 'eventToClient' | 'clientToWorld'>;
  readonly regions: Pick<PageRegions, 'root'>;
  readonly selection: Pick<
    PageSelection,
    'add' | 'moveToRegion' | 'notes' | 'remove'
  >;
  readonly sizes: Pick<PageSizes, 'screenToWorld2D'>;
}

export interface IDraggingReact {
  active: boolean;

  /** The notes being dragged. */
  noteIds: Record<string, boolean>;

  dropRegionId?: string;
  dropIndex?: number;
}

export class NoteDragging {
  readonly page: DraggingPage;

  private react: UnwrapRef<IDraggingReact>;

  /** Where the notes came from, and where they will end up. */
  private initialRegionId?: string;
  private finalRegionId?: string;

  initialPointerPos: Vec2 = new Vec2();
  originalNotePositions: Record<string, Vec2> = {};

  private _cancelPointerEvents?: () => void;

  constructor(input: { page: DraggingPage }) {
    this.page = input.page;

    this.react = refProp<IDraggingReact>(this, 'react', {
      active: false,
      noteIds: {},
    });
  }

  get active() {
    return this.react.active;
  }
  get dropRegionId() {
    return this.react.dropRegionId;
  }
  get dropIndex() {
    return this.react.dropIndex;
  }

  /** The pointer is over a place where the dragged notes could be dropped. */
  hoverDrop(regionId: string, index: number) {
    this.react.dropRegionId = regionId;
    this.react.dropIndex = index;
  }

  /** The pointer left it. */
  leaveDrop() {
    this.react.dropRegionId = undefined;
    this.react.dropIndex = undefined;
  }
  get noteIds() {
    return this.react.noteIds;
  }

  start(params: { note: PageNote; event: PointerEvent }) {
    if (this.page.readOnly) {
      return;
    }

    // Prevent dragging unmovable notes

    if (
      this.page.activeElem.value?.type === 'note' &&
      !this.page.activeElem.value.react.collab.movable
    ) {
      if (params.event.pointerType !== 'mouse') {
        this.page.panning.start(params.event);
      }

      return;
    }

    this.react = { active: false, noteIds: {} };

    this.initialPointerPos = this.page.pos.eventToClient(params.event);

    this._cancelPointerEvents = listenPointerEvents(params.event, {
      dragStartDistance: 5,

      dragStart: () => this._dragStart(params),
      dragUpdate: this._dragUpdate,
      dragEnd: this._dragFinish,
    });
  }

  private _dragStart = async (params: {
    note: PageNote;
    event: PointerEvent;
  }) => {
    this.initialRegionId = this.page.activeRegion.value.id;
    this.finalRegionId = this.page.id;

    if (isCtrlDown(params.event)) {
      this.page.selection.add(params.note);

      await this.page.cloning.perform({ shiftNotes: false });
    }

    // Update note dragging states

    for (const selectedNote of this.page.selection.notes) {
      this.react.noteIds[selectedNote.id] = selectedNote.react.collab.movable;

      if (!selectedNote.react.dragging) {
        this.page.selection.remove(selectedNote);
      }
    }

    // Drag out of note

    if (this.page.activeRegion.value.type === 'note') {
      await this._dragOut();
    }

    // Store original note positions

    this.originalNotePositions = {};

    for (const selectedNote of this.page.selection.notes) {
      this.originalNotePositions[selectedNote.id] = new Vec2(
        selectedNote.react.collab.pos,
      );
    }

    this.react.active = true;
  };

  private _dragUpdate = (event: PointerEvent) => {
    if (!this.react.active) {
      return;
    }

    const clientPos = this.page.pos.eventToClient(event);

    let worldDiff = this.page.sizes.screenToWorld2D(
      clientPos.sub(this.initialPointerPos),
    );

    if (event.shiftKey) {
      worldDiff = lockToDominantAxis(worldDiff);
    }

    // Move selected notes

    this.page.collab.doc.transact(() => {
      for (const selectedNote of this.page.selection.notes) {
        const newPos = sanitizePos(
          this.originalNotePositions[selectedNote.id].add(worldDiff),
        );

        selectedNote.react.collab.pos.x = newPos.x;
        selectedNote.react.collab.pos.y = newPos.y;
      }
    });
  };

  private async _dragOut(): Promise<void> {
    // Store note positions

    // By id: the same note may be reached as a raw object or a reactive proxy
    const prevCenters = new Map<string, { note: PageNote; center: Vec2 }>();

    for (const selectedNote of this.page.selection.notes) {
      const worldRect = selectedNote.getWorldRect('note-frame');

      if (worldRect == null) {
        continue;
      }

      prevCenters.set(selectedNote.id, {
        note: selectedNote,
        center: worldRect.center,
      });
    }

    // Move notes to page region

    const oldRegion = this.page.activeRegion.value;

    this.page.selection.moveToRegion(this.page.regions.root);

    // Obtain active region

    if (oldRegion.type === 'page') {
      return;
    }

    // Adjust note positions and sizes
    // With mouse in the center of the active element

    if (oldRegion.react.collab.container.spatial) {
      // Drag out of spatial container

      const containerWorldTopLeft = oldRegion.getContainerWorldRect()?.topLeft;

      if (containerWorldTopLeft == null) {
        return;
      }

      this.page.collab.doc.transact(() => {
        for (const selectedNote of this.page.selection.notes) {
          const newPos = new Vec2(selectedNote.react.collab.pos).add(
            containerWorldTopLeft,
          );

          selectedNote.react.collab.pos.x = newPos.x;
          selectedNote.react.collab.pos.y = newPos.y;
        }
      });
    } else {
      // Drag out of list container

      await nextTick();

      const activeElem = this.page.activeElem.value;

      if (activeElem?.type !== 'note') {
        return;
      }

      // Without where the dragged note was, there is no offset to keep
      const activeCenter = prevCenters.get(activeElem.id)?.center;

      if (activeCenter == null) {
        return;
      }

      await Promise.all(
        this.page.selection.notes.map((note) =>
          watchUntilTrue(() => note.react.loaded),
        ),
      );

      this.page.collab.doc.transact(() => {
        const worldPos = this.page.pos.clientToWorld(this.initialPointerPos);
        const mouseOffset = worldPos.sub(activeCenter);

        for (const {
          note: selectedNote,
          center: prevCenter,
        } of prevCenters.values()) {
          const worldRect = selectedNote.getWorldRect('note-frame');

          if (worldRect == null) {
            continue;
          }

          const result = dragOutOfListPosition({
            prevCenter,
            mouseOffset,
            worldSize: worldRect.size,
            anchor: new Vec2(selectedNote.react.collab.anchor),
          });

          selectedNote.react.collab.pos.x = result.x;
          selectedNote.react.collab.pos.y = result.y;
        }
      });
    }
  }

  private _dragFinish = () => {
    if (this.react.active && this.finalRegionId !== this.initialRegionId) {
      this._stampMoved();
    }

    this.react.active = false;

    this.react.noteIds = {};
    this.leaveDrop();
  };

  /** Records, on the selected notes, when they changed region. */
  private _stampMoved() {
    const date = roundTimeToMinutes(Date.now());

    this.page.collab.doc.transact(() => {
      for (const selectedNote of this.page.selection.notes) {
        // A collaborator may have deleted the note during the drag
        const stored = this.page.collab.store.notes[selectedNote.id];

        if (stored != null && stored.movedAt !== date) {
          stored.movedAt = date;
        }
      }
    });
  }

  /**
   * Ends the drag by putting the dragged notes into a note that holds others
   * (at `dropIndex`, or last), keeping where they are on screen.
   */
  async drop(parentNote: PageNote, dropIndex?: number) {
    this.finalRegionId = parentNote.id;

    this.page.collab.doc.transact(() => {
      const containerWorldPos = parentNote.getContainerWorldRect()?.topLeft;

      if (containerWorldPos == null) {
        return;
      }

      for (const selectedNote of this.page.selection.notes) {
        const newPos = new Vec2(selectedNote.react.collab.pos).sub(
          containerWorldPos,
        );

        selectedNote.react.collab.pos.x = newPos.x;
        selectedNote.react.collab.pos.y = newPos.y;
      }
    });

    dropIndex ??= parentNote.react.notes.length;

    this.page.selection.moveToRegion(
      parentNote,
      parentNote.react.notes[dropIndex - 1]?.id,
    );

    this.cancel();

    await nextTick();

    this.page.selection.notes.at(-1)?.scrollIntoView();
  }

  cancel = () => {
    this._cancelPointerEvents?.();

    this._dragFinish();
  };
}
