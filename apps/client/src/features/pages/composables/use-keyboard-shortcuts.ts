import { Vec2 } from '@stdlib/misc';
import { useEventListener } from '@vueuse/core';
import { mainLogger } from 'src/boot/logger.client';
import { $quasar } from 'src/core/helpers';
import type { Pages } from 'src/features/pages/pages';
import { unsetNode } from 'src/features/text-editor/utils';
import InsertImageDialog from 'src/features/toolbar/InsertImageDialog.vue';
import InsertLinkDialog from 'src/features/toolbar/InsertLinkDialog.vue';
import TakeScreenshotDialog from 'src/features/toolbar/TakeScreenshotDialog.vue';
import { modsMatch } from 'src/shared/utils/misc';

export function useKeyboardShortcuts(pages: Pages) {
  useEventListener('keydown', async (event) => {
    if (await onKeyDown(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  });

  async function onKeyDown(event: KeyboardEvent): Promise<any> {
    mainLogger.info(`Keydown: ${event.code}`);

    const page = pages?.react?.page;

    if (page == null) {
      return;
    }

    const target = event.target as HTMLElement;

    const isEditingElem = page.editing.react.active && target.isContentEditable;

    if (isEditingElem) {
      if (modsMatch(event, []) && event.code === 'Escape') {
        page.editing.stop();
        return true;
      }

      if (modsMatch(event, ['Control']) && event.code === 'Space') {
        page.editing.format((chain) => chain.clearNodes().unsetAllMarks());
        return true;
      }

      if (modsMatch(event, ['Alt']) && event.code === 'Digit1') {
        page.editing.format((chain) => chain.toggleHeading({ level: 1 }));
        return true;
      }
      if (modsMatch(event, ['Alt']) && event.code === 'Digit2') {
        page.editing.format((chain) => chain.toggleHeading({ level: 2 }));
        return true;
      }
      if (modsMatch(event, ['Alt']) && event.code === 'Digit3') {
        page.editing.format((chain) => chain.toggleHeading({ level: 3 }));
        return true;
      }
      if (modsMatch(event, ['Alt']) && event.code === 'Digit3') {
        page.editing.format((chain, editor) =>
          unsetNode(pages.env.tiptap(), editor, chain, 'heading'),
        );
        return true;
      }

      if (modsMatch(event, ['Control']) && event.code === 'KeyK') {
        $quasar().dialog({ component: InsertLinkDialog });
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyK') {
        page.editing.format((chain) => chain.unsetMark('link'));
        return true;
      }

      if (modsMatch(event, ['Control']) && event.code === 'KeyM') {
        page.editing.format((chain) => chain.addInlineMath());
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyM') {
        page.editing.format((chain) => chain.addMathBlock());
        return true;
      }

      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyQ') {
        page.editing.format((chain) => chain.toggleBlockquote());
        return true;
      }
      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyC') {
        page.editing.format((chain) => chain.toggleCodeBlock());
        return true;
      }
      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyR') {
        page.editing.format((chain) => chain.setHorizontalRule());
        return true;
      }
      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyI') {
        $quasar().dialog({ component: InsertImageDialog });
        return true;
      }
      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyY') {
        $quasar()
          .dialog({
            title: 'Insert YouTube video',
            message: 'Enter the video URL:',

            prompt: {
              type: 'url',
              model: '',
              filled: true,
            },
            color: 'primary',

            cancel: { flat: true, color: 'negative' },

            focus: 'cancel',
          })
          .onOk((url: string) =>
            page.editing.format((chain) =>
              chain.setYoutubeVideo({
                src: url,
              }),
            ),
          );
        return true;
      }

      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyT') {
        page.editing.format((chain) =>
          chain.insertTable({
            rows: 3,
            cols: 3,
            withHeaderRow: false,
          }),
        );
        return true;
      }
    }

    if (
      modsMatch(event, []) &&
      event.code === 'Escape' &&
      page.findAndReplace.react.active
    ) {
      page.findAndReplace.react.active = false;
      return true;
    }

    if (
      modsMatch(event, []) &&
      event.code === 'F3' &&
      page.findAndReplace.react.active
    ) {
      await page.findAndReplace.findNext();
      return true;
    }

    if (
      modsMatch(event, ['Shift']) &&
      event.code === 'F3' &&
      page.findAndReplace.react.active
    ) {
      await page.findAndReplace.findPrev();
      return true;
    }

    if (modsMatch(event, ['Control']) && event.code === 'KeyF') {
      page.findAndReplace.react.active =
        !page.findAndReplace.react.active || page.findAndReplace.react.replace;
      page.findAndReplace.react.replace = false;
      return true;
    }

    if (
      !isEditingElem &&
      modsMatch(event, ['Control']) &&
      event.code === 'KeyH'
    ) {
      page.findAndReplace.react.active =
        !page.findAndReplace.react.active || !page.findAndReplace.react.replace;
      page.findAndReplace.react.replace = true;
      return true;
    }

    const isEditingInput =
      target.nodeName === 'INPUT' ||
      target.nodeName === 'TEXTAREA' ||
      target.isContentEditable;

    if (!isEditingInput) {
      const activeElem = page.activeElem.value;

      // Basic

      if (modsMatch(event, ['Control']) && event.code === 'KeyX') {
        await page.clipboard.cut();
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'KeyC') {
        await page.clipboard.copy();
        return true;
      }
      if (
        modsMatch(event, ['Control']) &&
        event.code === 'KeyV' &&
        window.clipboardData
      ) {
        await page.clipboard.paste();
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'KeyD') {
        await page.cloning.perform();
        return true;
      }

      if (modsMatch(event, ['Control']) && event.code === 'KeyZ') {
        page.undoRedo.undo();
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'KeyY') {
        page.undoRedo.redo();
        return true;
      }

      if (modsMatch(event, ['Control']) && event.code === 'KeyA') {
        page.selection.selectAll();
        return true;
      }
      if (modsMatch(event, []) && event.code === 'Delete') {
        page.deleting.perform();
        return true;
      }

      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyS') {
        $quasar().dialog({ component: TakeScreenshotDialog });
        return true;
      }

      // Formatting

      if (modsMatch(event, ['Control']) && event.code === 'KeyB') {
        page.editing.toggleMark('bold');
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'KeyI') {
        page.editing.toggleMark('italic');
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyX') {
        page.editing.toggleMark('strike');
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'KeyU') {
        page.editing.toggleMark('underline');
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'Space') {
        page.editing.format((chain) => chain.clearNodes().unsetAllMarks());
        return true;
      }

      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyL') {
        page.editing.format((chain) => chain.setTextAlign('left'));
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyE') {
        page.editing.format((chain) => chain.setTextAlign('center'));
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyR') {
        page.editing.format((chain) => chain.setTextAlign('right'));
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyJ') {
        page.editing.format((chain) => chain.setTextAlign('justify'));
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyH') {
        page.editing.format((chain) => chain.toggleHighlight());
        return true;
      }

      if (modsMatch(event, ['Control']) && event.code === 'Comma') {
        page.editing.toggleMark('subscript');
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'Period') {
        page.editing.toggleMark('superscript');
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'KeyK') {
        $quasar().dialog({ component: InsertLinkDialog });
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'KeyK') {
        page.editing.format((chain) => chain.unsetMark('link'));
        return true;
      }
      if (modsMatch(event, ['Control']) && event.code === 'KeyE') {
        page.editing.toggleMark('code');
        return true;
      }

      if (modsMatch(event, ['Alt']) && event.code === 'Digit1') {
        page.editing.toggleNode('heading', { level: 1 });
        return true;
      }
      if (modsMatch(event, ['Alt']) && event.code === 'Digit2') {
        page.editing.toggleNode('heading', { level: 2 });
        return true;
      }
      if (modsMatch(event, ['Alt']) && event.code === 'Digit3') {
        page.editing.toggleNode('heading', { level: 3 });
        return true;
      }
      if (modsMatch(event, ['Alt']) && event.code === 'Digit0') {
        page.editing.format((chain, editor) =>
          unsetNode(pages.env.tiptap(), editor, chain, 'heading'),
        );
        return true;
      }

      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'Digit7') {
        page.editing.format((chain) => chain.toggleOrderedList());
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'Digit8') {
        page.editing.format((chain) => chain.toggleBulletList());
        return true;
      }
      if (modsMatch(event, ['Control', 'Shift']) && event.code === 'Digit9') {
        page.editing.format((chain) => chain.toggleTaskList());
        return true;
      }

      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyQ') {
        page.editing.format((chain) => chain.toggleBlockquote());
        return true;
      }
      if (modsMatch(event, ['Alt', 'Shift']) && event.code === 'KeyC') {
        page.editing.format((chain) => chain.toggleCodeBlock());
        return true;
      }

      // Others

      if (modsMatch(event, []) && event.code === 'F2' && activeElem != null) {
        await page.editing.start(activeElem);
        return true;
      }

      if (
        modsMatch(event, []) &&
        event.code === 'Backspace' &&
        activeElem == null
      ) {
        await pages.goBackward();
        return true;
      }
      if (
        modsMatch(event, []) &&
        event.code === 'Backspace' &&
        activeElem != null
      ) {
        await page.editing.start(activeElem);
        page.editing.react.editor?.commands.deleteSelection();
        return true;
      }

      if (modsMatch(event, []) && event.code === 'ArrowLeft') {
        page.selection.shift(new Vec2(-(1 / page.camera.zoom), 0));
        return true;
      }
      if (modsMatch(event, []) && event.code === 'ArrowRight') {
        page.selection.shift(new Vec2(1 / page.camera.zoom, 0));
        return true;
      }
      if (modsMatch(event, []) && event.code === 'ArrowUp') {
        page.selection.shift(new Vec2(0, -(1 / page.camera.zoom)));
        return true;
      }
      if (modsMatch(event, []) && event.code === 'ArrowDown') {
        page.selection.shift(new Vec2(0, 1 / page.camera.zoom));
        return true;
      }
    }
  }
}
