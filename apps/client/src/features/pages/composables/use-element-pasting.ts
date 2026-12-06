import { isDetachedDOM } from '@stdlib/misc';
import { useEventListener } from '@vueuse/core';
import { mainLogger } from 'src/boot/logger.client';
import type { Pages } from 'src/features/pages/pages';

export function useElementPasting(pages: Pages) {
  useEventListener(
    'paste' as any,
    async (event: ClipboardEvent) => {
      const target = event.target as HTMLElement;

      if (
        target.nodeName === 'INPUT' ||
        target.nodeName === 'TEXTAREA' ||
        target.isContentEditable ||
        target.closest('.ProseMirror') != null ||
        isDetachedDOM(target)
      ) {
        return;
      }

      mainLogger.sub('useElementPasting').info('Perform');

      const text = (event.clipboardData || window.clipboardData).getData(
        'text',
      );

      await pages.react.page.clipboard.paste(text);
    },
    { capture: true },
  );
}
