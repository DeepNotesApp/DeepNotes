import { useEventListener } from '@vueuse/core';
import { uiStore } from 'src/core/stores';
import { mainLogger } from 'src/shared/utils/logger';

export function useTableContextMenu() {
  useEventListener('contextmenu', (event) => {
    let elem = event.target as HTMLElement | null;

    if (!elem?.isContentEditable) {
      return;
    }

    while (elem != null) {
      if (elem.nodeName === 'TD' || elem.nodeName === 'TH') {
        mainLogger.sub('useTableContextMenu').info('Show table context menu');

        event.preventDefault();

        uiStore().tableContextMenu = true;
        uiStore().tableContextMenuPos = {
          x: Math.min(event.clientX, document.body.clientWidth - 400),
          y: Math.min(event.clientY, document.body.clientHeight - 192),
        };

        return;
      }

      elem = elem.parentElement;
    }

    uiStore().tableContextMenu = false;
  });
}
