import type { InjectionKey } from 'vue';
import { inject } from 'vue';

import type { Pages } from './pages';

/**
 * The page system of the running app, handed to components through Vue's
 * injection (provided once at startup, see boot/pages.universal.ts), so a
 * component test can provide a fake and nothing imports the global.
 *
 * `current` is read when asked for: the pages layout closes it on leaving, and
 * the next one to ask gets a new one.
 */
export interface PagesProvider {
  readonly current: Pages;
}

export const PAGES_KEY: InjectionKey<PagesProvider> = Symbol('pages');

/**
 * Returns the page system itself; call it in `setup`. Components live inside
 * the pages layout, which closes the page system only after them, so what they get here stays theirs for their whole life.
 */
export function usePages(): Pages {
  const provider = inject(PAGES_KEY);

  if (provider == null) {
    throw new Error('The page system is not provided.');
  }

  return provider.current;
}
