import { listenPointerEvents } from '@stdlib/misc';
import { Rect } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import { isCtrlDown } from 'src/shared/utils/misc';
import { nextTick } from 'vue';

import type { Page } from '../page';
import type { NoteSection, NoteSide } from './note';
import type { PageNote } from './note';
import {
  resizeOutcome,
  resizeRectToPointer,
  resizeSelectedNote,
} from './resize-math';

export class NoteResizing {
  readonly page: Page;

  side!: NoteSide;
  section!: NoteSection | null;

  constructor(input: { page: Page }) {
    this.page = input.page;
  }

  async start(
    event: PointerEvent,
    note: PageNote,
    side: NoteSide,
    section?: NoteSection,
  ) {
    if (this.page.react.readOnly) {
      return;
    }

    this.side = side;
    this.section = section ?? null;

    this.page.activeElem.set(note);

    for (const selectedNote of this.page.selection.react.notes) {
      const worldRect = selectedNote.getWorldRect('note-frame');

      if (worldRect == null) {
        continue;
      }

      let resizeRect;

      if (this.section != null && note.react.collab[this.section].enabled) {
        const sectionRect = note.getWorldRect(`note-${this.section}-section`);

        if (sectionRect == null) {
          continue;
        }

        resizeRect = new Rect(
          new Vec2(worldRect.topLeft.x, sectionRect.topLeft.y),
          new Vec2(worldRect.bottomRight.x, sectionRect.bottomRight.y),
        );
      } else {
        resizeRect = worldRect;
      }

      selectedNote.react.resizing = {
        oldWorldRect: new Rect(worldRect),
        newWorldRect: new Rect(worldRect),

        section,

        oldResizeRect: new Rect(resizeRect),
        newResizeRect: new Rect(resizeRect),
      };
    }

    listenPointerEvents(event, {
      move: this._update,
      up: this._finish,
    });
  }

  private _update = (event: PointerEvent) => {
    const activeNote = this.page.activeElem.react.value;

    if (activeNote?.type !== 'note' || activeNote.react.resizing == null) {
      return;
    }

    const active = activeNote.react.resizing;

    active.newResizeRect = resizeRectToPointer(
      active.oldResizeRect,
      this.side,
      this.page.pos.eventToWorld(event),
      isCtrlDown(event) || this.page.app.env.isMobileAltKeyDown(),
    );

    for (const selectedNote of this.page.selection.react.notes) {
      if (selectedNote.react.resizing == null) {
        continue;
      }

      selectedNote.react.resizing.active = true;

      Object.assign(
        selectedNote.react.resizing,
        resizeSelectedNote(active, selectedNote.react.resizing, this.side),
      );
    }
  };

  private _finish = () => {
    for (const selectedNote of this.page.selection.react.notes) {
      const resizing = selectedNote.react.resizing;

      if (resizing == null) {
        continue;
      }

      const outcome = resizeOutcome(
        resizing,
        new Vec2(selectedNote.react.collab.anchor),
        resizing.section != null,
      );

      if (outcome.width != null) {
        selectedNote.react.collab.width[selectedNote.react.sizeProp] =
          outcome.width.toString();
      }

      if (resizing.section != null && outcome.height != null) {
        selectedNote.react.collab[resizing.section].height[
          selectedNote.react.sizeProp
        ] = outcome.height.toString();
      }

      const newPos = new Vec2(selectedNote.react.collab.pos).add(
        outcome.posDiff,
      );

      selectedNote.react.collab.pos.x = newPos.x;
      selectedNote.react.collab.pos.y = newPos.y;

      selectedNote.react.resizing = undefined;
    }
  };

  fitContent(side: string, section: NoteSection) {
    this.page.selection.react.notes.forEach(async (note) => {
      const oldFrameRect = note.getWorldRect('note-frame');

      if (oldFrameRect == null) {
        return;
      }

      if (side.includes('n') || side.includes('s')) {
        note.react.collab[section].height[note.react.sizeProp] = 'Auto';
      }

      if (side.includes('w') || side.includes('e')) {
        note.react.collab.width[note.react.sizeProp] = 'Auto';
      }

      await nextTick();

      const newFrameRect = note.getWorldRect('note-frame');

      if (newFrameRect == null) {
        return;
      }

      const topLeftOffset = newFrameRect.topLeft.sub(oldFrameRect.topLeft);
      const bottomRightOffset = newFrameRect.bottomRight.sub(
        oldFrameRect.bottomRight,
      );

      if (side.includes('w')) {
        note.react.collab.pos.x -= bottomRightOffset.x;
      }

      if (side.includes('n')) {
        note.react.collab.pos.y -= bottomRightOffset.y;
      }

      if (side.includes('e')) {
        note.react.collab.pos.x -= topLeftOffset.x;
      }

      if (side.includes('s')) {
        note.react.collab.pos.y -= topLeftOffset.y;
      }
    });
  }
}
