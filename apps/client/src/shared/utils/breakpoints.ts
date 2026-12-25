import { useMediaQuery } from '@vueuse/core';

/**
 * Narrower than Tailwind's `md` (tailwind.css): a phone, where the sidebars
 * cover the page instead of sitting beside it. For layout alone, prefer the
 * `md:` and `max-md:` classes.
 */
export const useIsNarrow = () => useMediaQuery('(max-width: 767.98px)');
