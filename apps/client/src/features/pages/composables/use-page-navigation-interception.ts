import { useEventListener } from '@vueuse/core';
import { mainLogger } from 'src/boot/logger.client';
import type { Pages } from 'src/features/pages/pages';
import { imageResizing } from 'src/features/text-editor/image-resize/NodeView.vue';
import { youtubeResizing } from 'src/features/text-editor/youtube-video/NodeView.vue';
import { handleError, isCtrlDown } from 'src/shared/utils/misc';

export function usePageNavigationInterception(pages: Pages) {
  useEventListener('click', async (event) => {
    try {
      const target = event.target as HTMLElement;

      // Ignore if it's not a link

      const closestAnchor = target.closest('a');

      if (closestAnchor == null) {
        return;
      }

      // Prevent if it's an empty link

      const href = closestAnchor?.getAttribute('href') ?? '';

      if (!href) {
        event.preventDefault();
        return;
      }

      // Prevent navigation from box selection

      if (target.classList.contains('note-spatial-container')) {
        event.preventDefault();
        return;
      }

      if (
        event.altKey ||
        pages.env.isMobileAltKeyDown() ||
        target.isContentEditable ||
        imageResizing.active ||
        youtubeResizing.active
      ) {
        mainLogger
          .sub('usePageNavigationInterception')
          .info('Prevent default action');

        event.preventDefault(); // Prevent default action

        return;
      }

      // Allow default action if it's not a page link

      if (
        !(
          href.startsWith('/pages/') ||
          href.startsWith('/groups/') ||
          href.startsWith('https://deepnotes.app/pages/') ||
          href.startsWith('https://deepnotes.app/groups/')
        )
      ) {
        mainLogger
          .sub('usePageNavigationInterception')
          .info(
            "[usePageNavigationInterception] Link doesn't point to a DeepNotes page: allow default action.",
          );
        return;
      }

      mainLogger.info(
        'Link points to a DeepNotes page: prevent default action.',
      );

      event.preventDefault(); // Prevent default

      const matches =
        href.match(
          /\/(?:pages|groups)\/([\w-]{21})(?:\?(?:note|elem)=([\w-]{21}))?/,
        ) ?? [];

      const id = matches[1];
      const elemId = matches[2];

      if (href.includes('/groups/')) {
        await pages.goToGroup(id, {
          fromParent: true,
          openInNewTab: isCtrlDown(event),
        });
      } else {
        await pages.goToPage(id, {
          fromParent: true,
          openInNewTab: isCtrlDown(event),
          elemId,
        });
      }
    } catch (error) {
      handleError(error);
    }
  });
}
