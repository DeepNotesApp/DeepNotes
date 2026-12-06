import type { Vec2 } from '@stdlib/misc';
import { getClipboardText, setClipboardText } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { every } from 'lodash';
import { mainLogger } from 'src/boot/logger.client';
import { $quasar } from 'src/code/helpers';
import { nextTick } from 'vue';

import type { Page } from '../page';
import {
  decodeClipboard,
  encodeClipboard,
  shiftRootNotes,
} from './clipboard-codec';
import type { PageElem } from './elem';

export class PageClipboard {
  readonly page: Page;

  constructor(input: { page: Page }) {
    this.page = input.page;
  }

  async copy() {
    // Serialize selection

    const clipboardObj = this.page.app.serialization.serialize(
      this.page.selection.react,
    );

    // Subtract center

    if (this.page.activeRegion.react.value.type === 'page') {
      const worldRect = this.page.regions.getWorldRect(
        this.page.selection.react,
      );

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
    if (this.page.react.readOnly) {
      return;
    }

    try {
      // Get from clipboard

      const clipboardObj = decodeClipboard(text ?? (await getClipboardText()), {
        allowJson: !!process.env.DEV,
      });

      // Get destination center

      const selectionWorldRect = this.page.regions.getWorldRect(
        this.page.selection.react,
      );

      let destCenter: Vec2;

      if (selectionWorldRect != null) {
        destCenter = selectionWorldRect.center.addScalar(8);
      } else {
        if (this.page.activeRegion.react.value.type === 'page') {
          destCenter = this.page.camera.react.pos;
        } else {
          destCenter =
            this.page.activeRegion.react.value.getContainerWorldRect()!
              .halfSize;
        }
      }

      // Center notes around destination center

      shiftRootNotes(clipboardObj, destCenter);

      // Deserialize into structure

      let destIndex;
      if (this.page.selection.react.notes.length > 0) {
        destIndex = this.page.selection.react.notes.at(-1)!.react.index + 1;
      }

      const destRegion = this.page.activeRegion.react.value;

      const { notes, arrows } = this.page.app.serialization.deserialize(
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
      $quasar().notify({
        message: 'Failed to paste from clipboard.',
        type: 'negative',
      });

      mainLogger.error(error);
    }
  }

  async cut() {
    await this.copy();

    this.page.deleting.perform();
  }
}
