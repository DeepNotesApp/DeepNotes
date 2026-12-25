// The few cookies the app reads itself. The tokens are `httpOnly`: only the
// server sees those.

export function parseCookies(header: string): Map<string, string> {
  const cookies = new Map<string, string>();

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');

    if (separator < 0) {
      continue;
    }

    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();

    try {
      cookies.set(name, decodeURIComponent(value));
    } catch {
      // Another script's cookie that is not URL-encoded
      cookies.set(name, value);
    }
  }

  return cookies;
}

export function getCookie(name: string): string | undefined {
  return parseCookies(document.cookie).get(name);
}

/** Only with the domain and path it was set with does a cookie go away. */
export function removeCookie(
  name: string,
  { domain, path = '/' }: { domain?: string; path?: string } = {},
) {
  document.cookie = [
    `${encodeURIComponent(name)}=`,
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    `Path=${path}`,
    ...(domain ? [`Domain=${domain}`] : []),
  ].join('; ');
}
