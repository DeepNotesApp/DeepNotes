import type { Fragment, Slice } from 'prosemirror-model';
import { Plugin } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { $quasar } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';

import {
  IMAGE_TOO_LARGE,
  isOversizeDataUrl,
  MAX_IMAGE_BYTES,
  readAsDataUrl,
} from './images';

/** The addresses of the images in pasted content. */
export function imageSources(content: Fragment) {
  const sources = new Set<string>();

  content.descendants((node) => {
    if (node.type.name === 'image' && typeof node.attrs.src === 'string') {
      sources.add(node.attrs.src);
    }
  });

  return [...sources];
}

/** Puts `replacement` in every image that points at `source`. */
export function replaceImageSource(
  view: EditorView,
  source: string,
  replacement: string,
) {
  const { tr } = view.state;

  view.state.doc.descendants((node, position) => {
    if (node.type.name === 'image' && node.attrs.src === source) {
      tr.setNodeMarkup(position, undefined, {
        ...node.attrs,
        src: replacement,
      });
    }
  });

  if (tr.docChanged) {
    // Part of the paste, as far as undo is concerned
    view.dispatch(tr.setMeta('addToHistory', false));
  }
}

/**
 * Copies a pasted image into the document, so that it stays when its host
 * takes it away and nobody reading the page is seen by that host. One that
 * cannot be read, or is too large, stays a link.
 */
async function embedImage(view: EditorView, source: string) {
  try {
    const blob = await (await fetch(source)).blob();

    if (!blob.type.startsWith('image/') || blob.size > MAX_IMAGE_BYTES) {
      return;
    }

    const dataUrl = await readAsDataUrl(blob);

    if (!view.isDestroyed) {
      replaceImageSource(view, source, dataUrl);
    }
  } catch {
    // Most hosts do not let another site read their images
    mainLogger.info('A pasted image stays a link: it could not be read');
  }
}

export const ProsemirrorPasteHandlerPlugin = new Plugin({
  props: {
    handlePaste(view: EditorView, _event: ClipboardEvent, slice: Slice) {
      const sources = imageSources(slice.content);

      if (sources.some(isOversizeDataUrl)) {
        $quasar().notify({ message: IMAGE_TOO_LARGE, color: 'negative' });

        return true;
      }

      for (const source of sources) {
        if (/^https?:/i.test(source)) {
          void embedImage(view, source);
        }
      }

      // The paste itself is the editor's to do: what follows it (paste rules,
      // links) depends on that
      return false;
    },
  },
});
