import type { Fragment, Slice } from 'prosemirror-model';
import { Plugin } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { mainLogger } from 'src/shared/utils/logger';

import { fileForPastedImage } from './pasted-files';

function countImages(content: Fragment) {
  let count = 0;

  content.descendants((node) => {
    if (node.type.name === 'image') {
      count++;
    }
  });

  return count;
}

export const ProsemirrorPasteHandlerPlugin = new Plugin({
  props: {
    handlePaste(view: EditorView, event: ClipboardEvent, slice: Slice) {
      async function embedImages(content: Fragment) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the library or the caller decides the type
        const promises: Promise<any>[] = [];

        content.forEach((node) => {
          promises.push(
            (async () => {
              try {
                if (node.type.name === 'image') {
                  if (node.attrs.src.startsWith('data:image')) {
                    return;
                  }

                  const imageBlob: Blob =
                    pastedFile ?? (await (await fetch(node.attrs.src)).blob());

                  const reader = new FileReader();

                  await new Promise<void>((resolve) => {
                    reader.addEventListener('loadend', () => {
                      // ProseMirror's attrs are typed read-only, and this one is a new node's own
                      const attrs: Record<string, unknown> = node.attrs;

                      attrs.src = reader.result;

                      resolve();
                    });

                    reader.readAsDataURL(imageBlob);
                  });
                } else {
                  await embedImages(node.content);
                }
              } catch (error) {
                mainLogger.error(error);
              }
            })(),
          );
        });

        await Promise.all(promises);
      }

      const pastedFile = fileForPastedImage(
        Array.from(event.clipboardData?.files ?? []),
        countImages(slice.content),
      );

      void embedImages(slice.content).then(() => {
        const { state } = view;
        const { tr } = state;

        view.dispatch(tr.replaceSelection(slice).scrollIntoView());
      });

      return true;
    },
  },
});
