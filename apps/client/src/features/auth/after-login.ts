// Where to go once logged in. Pure: the route, the storage and the origin are
// given, so a spec can check it.

const DEFAULT_PATH = '/pages';
const STORAGE_KEY = 'afterFirstLogin';

type LocalStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * The path in `redirect` if it is one of this site. It comes from the address
 * bar, so anyone can write a link with another site (or a `javascript:` URL).
 */
export function localPath(redirect: unknown, origin: string) {
  if (typeof redirect !== 'string') {
    return undefined;
  }

  try {
    const url = new URL(redirect, origin);

    // A path that begins with two slashes is the address of another site
    return url.origin === origin
      ? url.pathname.replace(/^\/+/, '/') + url.search + url.hash
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Someone who registers to buy Pro goes on to the pricing page at the first
 * login. Kept in the browser: the verification mail opens another tab, whose
 * address knows nothing about it.
 */
export function rememberPlanChoice(plan: unknown, local: LocalStorage) {
  if (plan === 'pro') {
    local.setItem(STORAGE_KEY, '/pricing');
  } else {
    local.removeItem(STORAGE_KEY);
  }
}

export function pathAfterLogin(input: {
  redirect: unknown;
  local: LocalStorage;
  origin: string;
}) {
  const remembered = input.local.getItem(STORAGE_KEY);

  input.local.removeItem(STORAGE_KEY);

  return (
    localPath(input.redirect, input.origin) ??
    localPath(remembered ?? undefined, input.origin) ??
    DEFAULT_PATH
  );
}
