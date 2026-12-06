import { Vec2 } from '@stdlib/misc';
import { useEventListener } from '@vueuse/core';
import { mainLogger } from 'src/boot/logger.client';
import type { Pages } from 'src/features/pages/pages';

export function useTableContextMenu(pages: Pages) {
  useEventListener('contextmenu', (event) => {
    let elem = event.target as HTMLElement | null;

    if (!elem?.isContentEditable) {
      return;
    }

    while (elem != null) {
      if (elem.nodeName === 'TD' || elem.nodeName === 'TH') {
        mainLogger.sub('useTableContextMenu').info('Show table context menu');

        event.preventDefault();

        pages.react.tableContextMenu = true;
        pages.react.tableContextMenuPos = new Vec2(
          Math.min(event.clientX, document.body.clientWidth - 400),
          Math.min(event.clientY, document.body.clientHeight - 192),
        );

        return;
      }

      elem = elem.parentElement;
    }

    pages.react.tableContextMenu = false;
  });
}
