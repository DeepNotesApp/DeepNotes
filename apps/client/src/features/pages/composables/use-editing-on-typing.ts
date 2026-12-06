import { useEventListener } from '@vueuse/core';
import { mainLogger } from 'src/boot/logger.client';
import type { Pages } from 'src/features/pages/pages';
import { isCtrlDown } from 'src/shared/utils/misc';

export function useEditingOnTyping(pages: Pages) {
  useEventListener('keypress', async (event) => {
    if (isCtrlDown(event)) {
      return;
    }

    const page = pages.react.page;

    if (page == null) {
      return;
    }

    const target = event.target as HTMLElement;

    if (
      target.nodeName === 'INPUT' ||
      target.nodeName === 'TEXTAREA' ||
      target.isContentEditable
    ) {
      return;
    }

    const activeElem = page.activeElem.react.value;

    if (activeElem == null) {
      return;
    }

    mainLogger.sub('useEditingOnTyping').info('Start');

    await page.editing.start(activeElem);

    if (page.editing.react.editor == null) {
      return;
    }

    let chain = page.editing.react.editor.chain().deleteSelection();

    if (event.key === 'Enter') {
      chain = chain.insertContent('<p></p><p></p>');
    } else {
      chain = chain.insertContent(event.key);
    }

    chain.run();
  });
}
