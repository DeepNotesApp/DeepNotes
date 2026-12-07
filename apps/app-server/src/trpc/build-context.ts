import type { RateLimitStore } from '@deeplib/data';
import type { dataHashes } from '@deeplib/data';
import type { DataAbstraction } from '@stdlib/data';
import type { IncomingHttpHeaders } from 'http';
import type { usingLocks } from 'src/data/redlock';
import { stripe } from 'src/stripe';
import {
  assertCorrectGroupPassword,
  assertSufficientGroupPermissions,
} from 'src/utils/groups';
import {
  assertCorrectUserPassword,
  assertNonDemoAccount,
  assertUserSubscribed,
} from 'src/utils/users';

// What procedures use of a request and a response. the ones the Worker makes satisfy these: the code doesn't depend on either server.

export interface RequestLike {
  headers: IncomingHttpHeaders;
  cookies: Record<string, string | undefined>;
  rawBody?: string | Buffer;
  socket: { remoteAddress?: string };

  // Set when the server in front of the code knows the visitor's address and
  // can't be lied to about it (Cloudflare Workers)
  trustedClientIp?: string;
}

/** The cookie attributes the procedures use */
export interface CookieSerializeOptions {
  expires?: Date;
  maxAge?: number;
  domain?: string;
  path?: string;
  secure?: boolean;
  httpOnly?: boolean;
  sameSite?: 'strict' | 'lax' | 'none' | boolean;
}

export interface ResponseLike {
  setCookie(
    name: string,
    value: string,
    options?: CookieSerializeOptions,
  ): unknown;
  clearCookie(name: string, options?: CookieSerializeOptions): unknown;
}

/**
 * For requests that have no response to put cookies on (a WebSocket's upgrade
 * is already answered): a procedure that tries is a bug, and says so.
 */
const noResponse: ResponseLike = {
  setCookie() {
    throw new Error('This request has no response to set a cookie on.');
  },
  clearCookie() {
    throw new Error('This request has no response to clear a cookie on.');
  },
};

/** What a request needs that holds a database connection or a cache */
export interface Services {
  rateLimits: RateLimitStore;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
  usingLocks: typeof usingLocks;
}

export function buildContext(input: {
  req: RequestLike;
  res?: ResponseLike;
  services: Services;
}) {
  return {
    req: input.req,
    res: input.res ?? noResponse,

    rateLimits: input.services.rateLimits,
    dataAbstraction: input.services.dataAbstraction,

    usingLocks: input.services.usingLocks,

    assertSufficientGroupPermissions,
    assertCorrectGroupPassword,

    assertCorrectUserPassword,
    assertUserSubscribed,
    assertNonDemoAccount,

    stripe,
  };
}

export type Context = ReturnType<typeof buildContext>;
