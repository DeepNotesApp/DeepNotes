const SITE = 'https://deepnotes.app';

/**
 * Turns what is stored in a note's link field into the address the note opens.
 *
 * The field is shared: any editor of the page writes it, and it reaches every
 * viewer. It must never become a script, so only http(s) addresses survive.
 * `javascript://%0Aalert(1)` and `data:` URLs are dropped (an empty result
 * means "no link").
 */
export function resolveNoteLinkUrl(stored: string | null | undefined) {
  const link = (stored ?? '').trim();

  if (link === '') {
    return '';
  }

  // Paths (and anything without a scheme separator) belong to the site
  if (link.startsWith('/')) {
    return `${SITE}${link}`;
  }

  if (!link.includes('://')) {
    return `${SITE}/${link}`;
  }

  // The browser parses the address with this same algorithm (it also ignores
  // tabs, newlines and leading spaces, which is how "java\tscript:" is made)
  let url: URL;

  try {
    url = new URL(link);
  } catch {
    return '';
  }

  return url.protocol === 'https:' || url.protocol === 'http:' ? link : '';
}
