import { Vec2 } from '@stdlib/misc';
import { getClipboardText, setClipboardText } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { every } from 'lodash';
import type { PagesEnv } from 'src/features/pages/pages-env';
import { mainLogger } from 'src/shared/utils/logger';
import { nextTick } from 'vue';

import type { Page } from '../page';
import {
  decodeClipboard,
  encodeClipboard,
  shiftRootNotes,
} from './clipboard-codec';
import type { PageElem } from './elem';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  | 'activeRegion'
  | 'camera'
  | 'collab'
  | 'deleting'
  | 'editing'
  | 'readOnly'
  | 'regions'
  | 'selection'
  | 'serialization'
>;

export class PageClipboard {
  readonly page: PageDeps;
  readonly env: Pick<PagesEnv, 'notifyError'>;

  constructor(input: { page: PageDeps; env: Pick<PagesEnv, 'notifyError'> }) {
    this.page = input.page;
    this.env = input.env;
  }

  async copy() {
    // Serialize selection

    const clipboardObj = this.page.serialization.serialize(this.page.selection);

    // Subtract center

    if (this.page.activeRegion.value.type === 'page') {
      const worldRect = this.page.regions.getWorldRect(this.page.selection);

      if (worldRect == null) {
        return;
      }

      const worldCenter = worldRect.center;

      shiftRootNotes(clipboardObj, worldCenter.mulScalar(-1));
    }

    // Copy to clipboard

    await setClipboardText(encodeClipboard(clipboardObj));
  }

  async paste(text?: string) {
    if (this.page.readOnly) {
      return;
    }

    try {
      // Get from clipboard

      const clipboardObj = decodeClipboard(text ?? (await getClipboardText()), {
        allowJson: !!process.env.DEV,
      });

      // Get destination center

      const selectionWorldRect = this.page.regions.getWorldRect(
        this.page.selection,
      );

      let destCenter: Vec2;

      if (selectionWorldRect != null) {
        destCenter = selectionWorldRect.center.addScalar(8);
      } else {
        if (this.page.activeRegion.value.type === 'page') {
          destCenter = this.page.camera.pos;
        } else {
          // The middle of the container, or its corner if it is not drawn
          destCenter =
            this.page.activeRegion.value.getContainerWorldRect()?.halfSize ??
            new Vec2();
        }
      }

      // Center notes around destination center

      shiftRootNotes(clipboardObj, destCenter);

      // Deserialize into structure

      const lastSelected = this.page.selection.notes.at(-1);
      const destIndex =
        lastSelected != null ? lastSelected.react.index + 1 : undefined;

      const destRegion = this.page.activeRegion.value;

      const { notes, arrows } = this.page.serialization.deserialize(
        clipboardObj,
        destRegion,
        destIndex,
      );

      // Recenter notes around destination center

      await nextTick();
      await watchUntilTrue(() => every(notes, (note) => note.react.loaded));

      const notesCenter = this.page.regions.getWorldRect({
        notes,
        arrows: [],
      })?.center;

      if (notesCenter != null) {
        const centerOffset = destCenter.sub(notesCenter);

        this.page.collab.doc.transact(() => {
          for (const note of notes) {
            note.react.collab.pos.x += centerOffset.x;
            note.react.collab.pos.y += centerOffset.y;
          }
        });
      }

      // Select notes

      this.page.selection.set(...(notes as PageElem[]).concat(arrows));
    } catch (error) {
      this.env.notifyError('Failed to paste from clipboard.');

      mainLogger.error(error);
    }
  }

  async cut() {
    await this.copy();

    this.page.deleting.perform();
  }

  // What the toolbar buttons do: the text being edited, or else the elements

  async copyInContext() {
    if (this.page.editing.editor != null) {
      const state = this.page.editing.editor.view.state;

      await setClipboardText(
        state.doc.cut(state.selection.from, state.selection.to).textContent,
      );
    } else {
      await this.copy();
    }
  }
  async cutInContext() {
    if (this.page.editing.editor != null) {
      await this.copyInContext();

      this.page.editing.editor.commands.deleteSelection();
    } else {
      await this.cut();
    }
  }
  async pasteInContext() {
    if (this.page.editing.editor != null) {
      const text = await getClipboardText();

      if (text != null) {
        this.page.editing.editor
          .chain()
          .focus()
          .deleteSelection()
          .insertContent(text)
          .run();
      }
    } else {
      await this.paste();
    }
  }
}
