import type { Page } from 'src/features/canvas/page';
import { promptDialog } from 'src/shared/ui/dialog';
import { handleError } from 'src/shared/utils/misc';

/** Asks for the address of a video and puts it in the text being edited. */
export async function insertYoutubeVideo(page: Pick<Page, 'editing'>) {
  try {
    const src = await promptDialog({
      title: 'Insert YouTube video',
      message: 'Enter the video URL:',
      type: 'url',
    });

    page.editing.format((chain) => chain.setYoutubeVideo({ src }));
  } catch (error) {
    handleError(error);
  }
}
