import { listenPointerEvents } from '@stdlib/misc';
import { Rect } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import type { PagesEnv } from 'src/features/pages/pages-env';
import { isCtrlDown } from 'src/shared/utils/misc';
import { nextTick, reactive } from 'vue';

import type { Page } from '../page';
import type { NoteSection, NoteSide } from './note';
import type { PageNote } from './note';
import {
  resizeOutcome,
  resizeRectToPointer,
  resizeSelectedNote,
} from './resize-math';
import type { NoteResizeState } from './resize-state';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'activeElem' | 'pos' | 'readOnly' | 'selection'>;

/** What this needs from the app around the page. */
type Env = Pick<PagesEnv, 'isMobileAltKeyDown'>;

export class NoteResizing {
  readonly page: PageDeps;
  readonly env: Env;

  /** The resizes in progress, by note id. This is the one place they live. */
  private readonly react = reactive({
    states: {} as Record<string, NoteResizeState>,
  });

  /** Which edge or corner, and which section, the resize in progress holds */
  private _grip?: { side: NoteSide; section: NoteSection | null };

  constructor(input: { page: PageDeps; env: Env }) {
    this.page = input.page;
    this.env = input.env;
  }

  get states() {
    return this.react.states;
  }

  async start(
    event: PointerEvent,
    note: PageNote,
    side: NoteSide,
    section?: NoteSection,
  ) {
    if (this.page.readOnly) {
      return;
    }

    const grip = { side, section: section ?? null };

    this._grip = grip;

    this.page.selection.activate(note);

    for (const selectedNote of this.page.selection.notes) {
      const worldRect = selectedNote.getWorldRect('note-frame');

      if (worldRect == null) {
        continue;
      }

      let resizeRect;

      if (grip.section != null && note.react.collab[grip.section].enabled) {
        const sectionRect = note.getWorldRect(`note-${grip.section}-section`);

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

      this.react.states[selectedNote.id] = {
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
    const activeNote = this.page.activeElem.value;

    if (activeNote?.type !== 'note' || activeNote.react.resizing == null) {
      return;
    }

    const active = activeNote.react.resizing;

    const grip = this._grip;

    if (grip == null) {
      return;
    }

    active.newResizeRect = resizeRectToPointer(
      active.oldResizeRect,
      grip.side,
      this.page.pos.eventToWorld(event),
      isCtrlDown(event) || this.env.isMobileAltKeyDown(),
    );

    for (const selectedNote of this.page.selection.notes) {
      if (selectedNote.react.resizing == null) {
        continue;
      }

      selectedNote.react.resizing.active = true;

      Object.assign(
        selectedNote.react.resizing,
        resizeSelectedNote(active, selectedNote.react.resizing, grip.side),
      );
    }
  };

  private _finish = () => {
    this._grip = undefined;

    for (const selectedNote of this.page.selection.notes) {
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

      delete this.react.states[selectedNote.id];
    }
  };

  fitContent(side: string, section: NoteSection) {
    this.page.selection.notes.forEach(async (note) => {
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
