import cookie from 'cookie';

type CookieSerializeOptions = cookie.CookieSerializeOptions;

/** The cookies of a request, as the server code expects them (a plain object) */
export function parseCookies(header: string | null) {
  return cookie.parse(header ?? '') as Record<string, string | undefined>;
}

/**
 * Collects the cookies a handler sets, as `Set-Cookie` header values, with the
 * `setCookie`/`clearCookie` interface the procedures use.
 */
export class CookieJar {
  readonly headers: string[] = [];

  setCookie(name: string, value: string, options?: CookieSerializeOptions) {
    this.headers.push(cookie.serialize(name, value, options));

    return this;
  }

  clearCookie(name: string, options?: CookieSerializeOptions) {
    this.headers.push(
      cookie.serialize(name, '', {
        ...options,
        expires: new Date(1),
        maxAge: undefined,
      }),
    );

    return this;
  }
}
