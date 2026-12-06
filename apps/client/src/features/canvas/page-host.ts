import type { PagesEnv } from '../pages/pages-env';
import type { Page } from './page';
import type { ISerialArrowInput, ISerialObjectInput } from './serial-format';

/**
 * What a page needs from the set of pages it lives in. `Pages` is one, and a
 * spec passes a small fake.
 */
export interface PageHost {
  readonly env: PagesEnv;

  /** The page on screen. */
  readonly page: Page;

  /** The note and the arrow the user makes new ones from. */
  readonly defaultNote: ISerialObjectInput;
  readonly defaultArrow: ISerialArrowInput;

  /** The page was opened: it goes to the front of the recent ones. */
  bump(pageId: string, parentPageId?: string): Promise<void>;
}
