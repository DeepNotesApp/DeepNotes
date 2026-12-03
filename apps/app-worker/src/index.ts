// The first import: it has to be in place before libsodium loads
import '@deeplib/workers/sodium';

import { CookieJar, parseCookies } from '@deeplib/workers/cookies';
import { startSodium } from '@deeplib/workers/sodium';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import sodium from 'libsodium-wrappers-sumo';
import { buildContext } from 'src/trpc/build-context';
import { appRouter } from 'src/trpc/router';
import { getClientIp } from 'src/utils/client-ip';

import { handleMultiStep, isMultiStepEndpoint } from './multi-step';
import { createRequestServices } from './services';

interface Env {
  // Postgres through Cloudflare Hyperdrive, which keeps the connections open
  // near the database. Optional: without it, every request connects itself.
  HYPERDRIVE?: { connectionString: string };

  // The server of the Node version, for what is not ported yet (the payment
  // webhooks). Optional.
  LEGACY_APP_SERVER_URL?: string;
}

const MAX_REQUESTS = 5 * 60 * 5;
const WINDOW_SECONDS = 5 * 60;

// The same origins the Node server accepts
function isCorsOriginAllowed(origin: string | null) {
  return (
    origin == null ||
    !!process.env.DEV ||
    origin === process.env.CLIENT_URL ||
    origin === 'capacitor://deepnotes.app' ||
    origin === 'http://localhost'
  );
}

function withHeaders(
  response: Response,
  origin: string | null,
  cookies: string[],
) {
  // Responses made by `new Response` can be changed. One from `fetch` can't.
  const result = new Response(response.body, response);

  result.headers.set('X-Content-Type-Options', 'nosniff');
  result.headers.set('Referrer-Policy', 'no-referrer');
  result.headers.set('Cross-Origin-Resource-Policy', 'same-site');

  if (origin != null) {
    result.headers.set('Access-Control-Allow-Origin', origin);
    result.headers.set('Access-Control-Allow-Credentials', 'true');
    result.headers.append('Vary', 'Origin');
  }

  for (const cookie of cookies) {
    result.headers.append('Set-Cookie', cookie);
  }

  return result;
}

async function handleTrpc(
  request: Request,
  origin: string | null,
  request_: ReturnType<typeof createRequestServices>,
) {
  startSodium();
  await sodium.ready;

  const cookieJar = new CookieJar();

  const response = await request_.run(() =>
    fetchRequestHandler({
      endpoint: '/trpc',
      req: request,
      router: appRouter,

      createContext: async () => {
        // Cloudflare itself says who the visitor is, and the visitor can't
        // change it
        const trustedClientIp =
          request.headers.get('cf-connecting-ip') ?? '0.0.0.0';

        const headers: Record<string, string> = {};

        request.headers.forEach((value, key) => (headers[key] = value));

        return buildContext({
          req: {
            headers,
            cookies: parseCookies(request.headers.get('cookie')),
            socket: {},
            trustedClientIp,
          },
          res: cookieJar,
          services: request_.services,
        });
      },

      onError: ({ error, path }) => {
        if (error.code === 'INTERNAL_SERVER_ERROR') {
          console.error(`tRPC ${path}:`, error);
        }
      },
    }),
  );

  return withHeaders(response, origin, cookieJar.headers);
}

// A limiter that can't count must not take the site down with it
async function isOverLimit(
  request: Request,
  request_: ReturnType<typeof createRequestServices>,
) {
  try {
    const ip = getClientIp({
      headers: {},
      socket: {},
      trustedClientIp: request.headers.get('cf-connecting-ip') ?? '0.0.0.0',
    });

    const count = await request_.run(() =>
      request_.services.rateLimits.hit(`http:${ip}`, WINDOW_SECONDS),
    );

    return count > MAX_REQUESTS;
  } catch (error) {
    console.error('Rate limit failed:', error);

    return false;
  }
}

export default {
  async fetch(request: Request, env: Env) {
    if (env.HYPERDRIVE != null) {
      process.env.POSTGRES_URL = env.HYPERDRIVE.connectionString;
    }

    const url = new URL(request.url);
    const origin = request.headers.get('origin');

    if (!isCorsOriginAllowed(origin)) {
      return new Response('Not allowed.', { status: 403 });
    }

    if (request.method === 'OPTIONS') {
      return withHeaders(
        new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers':
              request.headers.get('access-control-request-headers') ??
              'content-type',
            'Access-Control-Max-Age': '600',
          },
        }),
        origin,
        [],
      );
    }

    // The multi-step endpoints are WebSockets on /trpc/ paths: not tRPC
    const isWebSocket = request.headers.get('upgrade') === 'websocket';

    if (url.pathname.startsWith('/trpc/') && !isWebSocket) {
      // One set of database connections for the whole request, closed once the
      // response is made (nothing streams)
      const request_ = createRequestServices();

      try {
        if (await isOverLimit(request, request_)) {
          return withHeaders(
            new Response('Too many requests.', { status: 429 }),
            origin,
            [],
          );
        }

        return await handleTrpc(request, origin, request_);
      } finally {
        await request_.close().catch(() => undefined);
      }
    }

    if (isWebSocket && isMultiStepEndpoint(url.pathname)) {
      const request_ = createRequestServices();

      try {
        if (await isOverLimit(request, request_)) {
          return new Response('Too many requests.', { status: 429 });
        }
      } finally {
        await request_.close().catch(() => undefined);
      }

      return handleMultiStep(request, url.pathname);
    }

    if (env.LEGACY_APP_SERVER_URL != null) {
      const target = new URL(
        url.pathname + url.search,
        env.LEGACY_APP_SERVER_URL,
      );

      return fetch(new Request(target, request));
    }

    return new Response('Not found.', { status: 404 });
  },
};
