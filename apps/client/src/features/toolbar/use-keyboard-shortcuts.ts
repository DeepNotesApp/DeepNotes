import { Vec2 } from '@stdlib/misc';
import { useEventListener } from '@vueuse/core';
import type { Page } from 'src/features/canvas/page';
import type { Pages } from 'src/features/pages/pages';
import { unsetNode } from 'src/features/text-editor/utils';
import InsertImageDialog from 'src/features/toolbar/InsertImageDialog.vue';
import InsertLinkDialog from 'src/features/toolbar/InsertLinkDialog.vue';
import type { Scope, ShortcutId } from 'src/features/toolbar/shortcuts';
import { matching } from 'src/features/toolbar/shortcuts';
import TakeScreenshotDialog from 'src/features/toolbar/TakeScreenshotDialog.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';
import { modsMatch } from 'src/shared/utils/misc';

/** What a shortcut works with. */
interface Context {
  page: Page;
  pages: Pages;

  /** The cursor is in the text of a note or arrow being edited. */
  isEditingElem: boolean;
}

/**
 * Does what the shortcut is for. Returns true if it did, so that the browser's
 * own handling is stopped; false or nothing leaves the key as it was (and lets
 * another shortcut with the same binding, or in the next scope, try).
 */
type Handler = (context: Context) => unknown;

type Handlers<S extends Scope> = { [Id in ShortcutId<S>]: Handler };

const tiptap = ({ pages }: Context) => pages.env.tiptap();

const handlers: { [S in Scope]: Handlers<S> } = {
  text: {
    stopEditing: ({ page }) => {
      page.editing.stop();
      return true;
    },

    clearFormatting: ({ page }) => {
      page.editing.format((chain) => chain.clearNodes().unsetAllMarks());
      return true;
    },

    heading1: ({ page }) => {
      page.editing.format((chain) => chain.toggleHeading({ level: 1 }));
      return true;
    },
    heading2: ({ page }) => {
      page.editing.format((chain) => chain.toggleHeading({ level: 2 }));
      return true;
    },
    heading3: ({ page }) => {
      page.editing.format((chain) => chain.toggleHeading({ level: 3 }));
      return true;
    },
    removeHeading: (context) => {
      context.page.editing.format((chain, editor) =>
        unsetNode(tiptap(context), editor, chain, 'heading'),
      );
      return true;
    },

    insertLink: () => {
      $quasar().dialog({ component: InsertLinkDialog });
      return true;
    },
    removeLink: ({ page }) => {
      page.editing.format((chain) => chain.unsetMark('link'));
      return true;
    },

    inlineMath: ({ page }) => {
      page.editing.format((chain) => chain.addInlineMath());
      return true;
    },
    mathBlock: ({ page }) => {
      page.editing.format((chain) => chain.addMathBlock());
      return true;
    },

    blockquote: ({ page }) => {
      page.editing.format((chain) => chain.toggleBlockquote());
      return true;
    },
    codeBlock: ({ page }) => {
      page.editing.format((chain) => chain.toggleCodeBlock());
      return true;
    },
    rule: ({ page }) => {
      page.editing.format((chain) => chain.setHorizontalRule());
      return true;
    },
    image: () => {
      $quasar().dialog({ component: InsertImageDialog });
      return true;
    },
    youtube: ({ page }) => {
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
    },
    table: ({ page }) => {
      page.editing.format((chain) =>
        chain.insertTable({
          rows: 3,
          cols: 3,
          withHeaderRow: false,
        }),
      );
      return true;
    },
  },

  page: {
    closeFind: ({ page }) => {
      if (!page.findAndReplace.active) {
        return false;
      }

      page.findAndReplace.close();
      return true;
    },
    findNext: async ({ page }) => {
      if (!page.findAndReplace.active) {
        return false;
      }

      await page.findAndReplace.findNext();
      return true;
    },
    findPrevious: async ({ page }) => {
      if (!page.findAndReplace.active) {
        return false;
      }

      await page.findAndReplace.findPrev();
      return true;
    },

    find: ({ page }) => {
      page.findAndReplace.toggleMode(false);
      return true;
    },
    // In a text, Ctrl+H is the browser's (history) and the editor's
    replace: ({ page, isEditingElem }) => {
      if (isEditingElem) {
        return false;
      }

      page.findAndReplace.toggleMode(true);
      return true;
    },
  },

  canvas: {
    cut: async ({ page }) => {
      await page.clipboard.cut();
      return true;
    },
    copy: async ({ page }) => {
      await page.clipboard.copy();
      return true;
    },
    // Only where the browser has no paste event of its own to give
    paste: async ({ page }) => {
      if (!window.clipboardData) {
        return false;
      }

      await page.clipboard.paste();
      return true;
    },
    duplicate: async ({ page }) => {
      await page.cloning.perform();
      return true;
    },

    undo: ({ page }) => {
      page.undoRedo.undo();
      return true;
    },
    redo: ({ page }) => {
      page.undoRedo.redo();
      return true;
    },

    selectAll: ({ page }) => {
      page.selection.selectAll();
      return true;
    },
    delete: ({ page }) => {
      page.deleting.perform();
      return true;
    },

    screenshot: () => {
      $quasar().dialog({ component: TakeScreenshotDialog });
      return true;
    },

    bold: ({ page }) => {
      page.editing.toggleMark('bold');
      return true;
    },
    italic: ({ page }) => {
      page.editing.toggleMark('italic');
      return true;
    },
    strike: ({ page }) => {
      page.editing.toggleMark('strike');
      return true;
    },
    underline: ({ page }) => {
      page.editing.toggleMark('underline');
      return true;
    },
    clearFormatting: ({ page }) => {
      page.editing.format((chain) => chain.clearNodes().unsetAllMarks());
      return true;
    },

    alignLeft: ({ page }) => {
      page.editing.format((chain) => chain.setTextAlign('left'));
      return true;
    },
    alignCenter: ({ page }) => {
      page.editing.format((chain) => chain.setTextAlign('center'));
      return true;
    },
    alignRight: ({ page }) => {
      page.editing.format((chain) => chain.setTextAlign('right'));
      return true;
    },
    justify: ({ page }) => {
      page.editing.format((chain) => chain.setTextAlign('justify'));
      return true;
    },
    highlight: ({ page }) => {
      page.editing.format((chain) => chain.toggleHighlight());
      return true;
    },

    subscript: ({ page }) => {
      page.editing.toggleMark('subscript');
      return true;
    },
    superscript: ({ page }) => {
      page.editing.toggleMark('superscript');
      return true;
    },
    insertLink: () => {
      $quasar().dialog({ component: InsertLinkDialog });
      return true;
    },
    removeLink: ({ page }) => {
      page.editing.format((chain) => chain.unsetMark('link'));
      return true;
    },
    code: ({ page }) => {
      page.editing.toggleMark('code');
      return true;
    },

    heading1: ({ page }) => {
      page.editing.toggleNode('heading', { level: 1 });
      return true;
    },
    heading2: ({ page }) => {
      page.editing.toggleNode('heading', { level: 2 });
      return true;
    },
    heading3: ({ page }) => {
      page.editing.toggleNode('heading', { level: 3 });
      return true;
    },
    removeHeading: (context) => {
      context.page.editing.format((chain, editor) =>
        unsetNode(tiptap(context), editor, chain, 'heading'),
      );
      return true;
    },

    orderedList: ({ page }) => {
      page.editing.format((chain) => chain.toggleOrderedList());
      return true;
    },
    bulletList: ({ page }) => {
      page.editing.format((chain) => chain.toggleBulletList());
      return true;
    },
    checklist: ({ page }) => {
      page.editing.format((chain) => chain.toggleTaskList());
      return true;
    },

    blockquote: ({ page }) => {
      page.editing.format((chain) => chain.toggleBlockquote());
      return true;
    },
    codeBlock: ({ page }) => {
      page.editing.format((chain) => chain.toggleCodeBlock());
      return true;
    },

    // What the toolbar offers, on the selection as well as in a text
    inlineMath: (context) => handlers.text.inlineMath(context),
    mathBlock: (context) => handlers.text.mathBlock(context),
    rule: (context) => handlers.text.rule(context),
    image: (context) => handlers.text.image(context),
    youtube: (context) => handlers.text.youtube(context),
    table: (context) => handlers.text.table(context),

    edit: async ({ page }) => {
      const activeElem = page.activeElem.value;

      if (activeElem == null) {
        return false;
      }

      await page.editing.start(activeElem);
      return true;
    },
    backspace: async ({ page, pages }) => {
      const activeElem = page.activeElem.value;

      if (activeElem == null) {
        await pages.goBackward();
      } else {
        await page.editing.start(activeElem);
        page.editing.editor?.commands.deleteSelection();
      }

      return true;
    },

    nudgeLeft: ({ page }) => {
      page.selection.shift(new Vec2(-(1 / page.camera.zoom), 0));
      return true;
    },
    nudgeRight: ({ page }) => {
      page.selection.shift(new Vec2(1 / page.camera.zoom, 0));
      return true;
    },
    nudgeUp: ({ page }) => {
      page.selection.shift(new Vec2(0, -(1 / page.camera.zoom)));
      return true;
    },
    nudgeDown: ({ page }) => {
      page.selection.shift(new Vec2(0, 1 / page.camera.zoom));
      return true;
    },
  },
};

export function useKeyboardShortcuts(pages: Pages) {
  useEventListener('keydown', async (event) => {
    if (await handleKeyDown(event, pages)) {
      event.preventDefault();
      event.stopPropagation();
    }
  });
}

/** Runs the shortcut the key is, if any; true if it did. */
export async function handleKeyDown(
  event: KeyboardEvent,
  pages: Pages,
): Promise<boolean> {
  mainLogger.info(`Keydown: ${event.code}`);

  const page = pages?.react?.page;

  if (page == null) {
    return false;
  }

  const target = event.target as HTMLElement;

  const isEditingElem = page.editing.active && target.isContentEditable;

  const isEditingInput =
    target.nodeName === 'INPUT' ||
    target.nodeName === 'TEXTAREA' ||
    target.isContentEditable;

  const context: Context = { page, pages, isEditingElem };

  const scopes: Scope[] = [
    ...(isEditingElem ? (['text'] as const) : []),
    'page',
    ...(isEditingInput ? [] : (['canvas'] as const)),
  ];

  for (const scope of scopes) {
    const ids = matching(scope, event, (mods) => modsMatch(event, mods));

    for (const id of ids) {
      const handler = (handlers[scope] as Record<string, Handler>)[id];

      if (await handler(context)) {
        return true;
      }
    }
  }

  return false;
}
