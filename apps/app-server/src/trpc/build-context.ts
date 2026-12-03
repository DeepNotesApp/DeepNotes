import type { IncomingHttpHeaders } from 'http';
import type { CookieSerializeOptions } from '@fastify/cookie';
import type { RateLimitStore } from '@deeplib/data';
import type { dataHashes } from '@deeplib/data';
import type { DataAbstraction } from '@stdlib/data';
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

// What procedures use of a request and a response. Fastify's satisfy these, and
// so do the ones the Worker makes: the code doesn't depend on either server.

export interface RequestLike {
  headers: IncomingHttpHeaders;
  cookies: Record<string, string | undefined>;
  rawBody?: string | Buffer;
  socket: { remoteAddress?: string };

  // Set when the server in front of the code knows the visitor's address and
  // can't be lied to about it (Cloudflare Workers)
  trustedClientIp?: string;
}

export interface ResponseLike {
  setCookie(
    name: string,
    value: string,
    options?: CookieSerializeOptions,
  ): unknown;
  clearCookie(name: string, options?: CookieSerializeOptions): unknown;
}

/** What a request needs that holds a database connection or a cache */
export interface Services {
  rateLimits: RateLimitStore;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
  usingLocks: typeof usingLocks;
}

export function buildContext(input: {
  req: RequestLike;
  res: ResponseLike;
  services: Services;
}) {
  return {
    req: input.req,
    res: input.res,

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
