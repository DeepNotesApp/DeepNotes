import { useEventListener } from '@vueuse/core';
import type { Pages } from 'src/features/pages/pages';
import {
  IMAGE_TOO_LARGE,
  MAX_IMAGE_BYTES,
  pastedImageFiles,
  readAsDataUrl,
} from 'src/features/text-editor/images';
import { $quasar } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';

export function useImagePasting(pages: Pages) {
  useEventListener(
    'paste',
    async (event: ClipboardEvent) => {
      const target = event.target as HTMLElement;

      if (target.closest('.ProseMirror') == null) {
        return;
      }

      const files = pastedImageFiles(event.clipboardData);

      if (files.length === 0) {
        return;
      }

      // Before the first wait: the editor must not paste as well
      event.preventDefault();

      mainLogger.sub('useImagePasting').info('Perform');

      // One after the other, to keep their order
      for (const file of files) {
        if (file.size > MAX_IMAGE_BYTES) {
          $quasar().notify({ message: IMAGE_TOO_LARGE, color: 'negative' });
          continue;
        }

        const src = await readAsDataUrl(file);

        pages.page?.editing.format((chain) => chain.setImage({ src }));
      }
    },
    { capture: true },
  );
}
