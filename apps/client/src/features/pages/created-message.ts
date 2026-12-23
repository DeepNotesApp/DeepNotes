import { maxFreePages } from '@deeplib/misc';

/** `numFreePages` counts the new page already; Pro users have no count */
export function pageCreatedMessage(numFreePages: number | undefined) {
  return numFreePages == null
    ? 'Page created successfully.'
    : `Page created successfully. (${numFreePages}/${maxFreePages})`;
}
