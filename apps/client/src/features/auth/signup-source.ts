import {
  HEARD_FROM_OPTIONS,
  type HeardFrom,
  normalizeSignupRef,
  SIGNUP_REF_PARAM,
} from '@deeplib/misc';

/**
 * Where a sign-up came from (see `@deeplib/misc` signup-source.ts). The tag of the first link
 * that brought the visitor is kept in the browser until they register, then forgotten. First
 * touch wins: a later link does not replace it, because the one that made them look is the one
 * that counts. Counting is never a reason to break the app, so every storage failure is silent.
 */

const KEY = 'signupRef';

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = ReadStorage & Pick<Storage, 'setItem' | 'removeItem'>;

/** Keeps the tag in `search` (a URL's query string) unless one is already kept. */
export function captureSignupRef(input: {
  search: string;
  storage: WriteStorage;
}) {
  try {
    if (storedSignupRef(input.storage) != null) {
      return;
    }

    // The first of several `ref`s, as `URLSearchParams.get` does
    const ref = normalizeSignupRef(
      new URLSearchParams(input.search).get(SIGNUP_REF_PARAM),
    );

    if (ref != null) {
      input.storage.setItem(KEY, ref);
    }
  } catch {
    // No storage (private mode, blocked): the sign-up is simply not attributed
  }
}

/** The kept tag, or null. What is stored is checked again: anyone can edit their own storage. */
export function storedSignupRef(storage: ReadStorage): string | null {
  try {
    return normalizeSignupRef(storage.getItem(KEY));
  } catch {
    return null;
  }
}

export function forgetSignupRef(storage: Pick<Storage, 'removeItem'>) {
  try {
    storage.removeItem(KEY);
  } catch {
    // Nothing to forget
  }
}

/** Shown in the registration form, in this order */
export const HEARD_FROM_LABELS: Record<HeardFrom, string> = {
  search: 'A web search',
  'hacker-news': 'Hacker News',
  reddit: 'Reddit',
  github: 'GitHub',
  friend: 'A friend or colleague',
  video: 'A video or article',
  other: 'Somewhere else',
};

export const HEARD_FROM_CHOICES = HEARD_FROM_OPTIONS.map((value) => ({
  value,
  label: HEARD_FROM_LABELS[value],
}));
