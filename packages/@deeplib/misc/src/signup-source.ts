/**
 * Where a sign-up came from, as far as the person chose to say. Two values, both stored in
 * plaintext next to the account, so both are tiny, fixed in shape and carry nothing about the
 * person: a tag from a link the maintainer placed by hand (`?ref=hn-show`), and an optional pick
 * from a short list. There is no free text on purpose: it would be one more thing the server can read.
 */

/** Lower case letters, digits, `_` and `-`: a tag a human typed into a link, never an id or an address */
export const SIGNUP_REF_PATTERN = /^[a-z0-9_-]{1,32}$/;

/** The one name of the query parameter, the browser's storage key and the column's meaning */
export const SIGNUP_REF_PARAM = 'ref';

/**
 * The tag, or null. Anything that is not exactly a valid tag is dropped, never repaired: a
 * wrongly cased or over-long value is more likely a stray than a tag the maintainer placed, and
 * a clamped one would count under a name nobody chose.
 */
export function normalizeSignupRef(value: unknown): string | null {
  return typeof value === 'string' && SIGNUP_REF_PATTERN.test(value)
    ? value
    : null;
}

/** What "How did you hear about DeepNotes?" offers. Append only: stored values keep their meaning */
export const HEARD_FROM_OPTIONS = [
  'search',
  'hacker-news',
  'reddit',
  'github',
  'friend',
  'video',
  'other',
] as const;

export type HeardFrom = (typeof HEARD_FROM_OPTIONS)[number];

export function normalizeHeardFrom(value: unknown): HeardFrom | null {
  return HEARD_FROM_OPTIONS.find((option) => option === value) ?? null;
}
