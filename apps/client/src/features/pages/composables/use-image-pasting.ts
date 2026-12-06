import { useEventListener } from '@vueuse/core';
import type { Pages } from 'src/features/pages/pages';
import { $quasar } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';

export function useImagePasting(pages: Pages) {
  useEventListener(
    'paste' as any,
    async (event: ClipboardEvent) => {
      const target = event.target as HTMLElement;

      if (
        target.closest('.ProseMirror') == null ||
        (event.clipboardData?.files?.length ?? 0) === 0
      ) {
        return;
      }

      mainLogger.sub('useImagePasting').info('Perform');

      for (const file of Array.from(event.clipboardData?.files ?? [])) {
        if (!file.type.startsWith('image/')) {
          continue;
        }

        if (file.size > 5 * 1024 * 1024) {
          $quasar().notify({
            message: 'Cannot upload images larger than 5MB.',
            color: 'negative',
          });
          continue;
        }

        const reader = new FileReader();

        reader.addEventListener('loadend', () => {
          pages.page.editing.format((chain) =>
            chain.setImage({
              src: reader.result as string,
            }),
          );
        });

        reader.readAsDataURL(file);
      }

      event.preventDefault();
    },
    { capture: true },
  );
}
