// The first import: it has to be in place before libsodium loads
import '@deeplib/workers/sodium';

import { CookieJar, parseCookies } from '@deeplib/workers/cookies';
import { startSodium } from '@deeplib/workers/sodium';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import sodium from 'libsodium-wrappers-sumo';
import { isSignatureError, webhook as stripeWebhook } from 'src/stripe-webhook';
import { buildContext } from 'src/trpc/build-context';
import { appRouter } from 'src/trpc/router';
import { ipLimitKey } from 'src/utils/client-ip';

import { handleClientError } from './client-error';
import { isCorsOriginAllowed } from './cors';
import { handleCspReport } from './csp-report';
import { handleHealth } from './health';
import { handleMultiStep, isMultiStepEndpoint } from './multi-step';
import { createRequestServices } from './services';

interface Env {
  // Postgres through Cloudflare Hyperdrive, which keeps the connections open
  // near the database. Optional: without it, every request connects itself.
  HYPERDRIVE?: { connectionString: string };
  // Cloudflare's rate limiter: its limit is in wrangler.jsonc
  FLOOD_LIMIT: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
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

/**
 * Stops floods without a database query per request. The count is Cloudflare's,
 * per location and approximate; the limits that guard accounts (logins, mails)
 * are exact and counted in the database.
 */
async function isOverLimit(request: Request, env: Env) {
  // A limiter that can't count must not take the site down with it
  try {
    const key = ipLimitKey(
      request.headers.get('cf-connecting-ip') ?? '0.0.0.0',
    );

    return !(await env.FLOOD_LIMIT.limit({ key })).success;
  } catch (error) {
    console.error('Rate limit failed:', error);

    return false;
  }
}

async function handleStripeWebhook(request: Request) {
  // The signature covers the exact bytes, so the body is read as text, once
  const rawBody = await request.text();

  const request_ = createRequestServices();

  try {
    // `run` makes the models use this request's database connection
    await request_.run(() =>
      stripeWebhook({
        ctx: buildContext({
          req: {
            headers: Object.fromEntries(request.headers),
            cookies: {},
            rawBody,
            socket: {},
          },
          services: request_.services,
        }),
      }),
    );

    // Publishing to the realtime servers must finish before the connections do
    await request_.close();

    return new Response('ok');
  } catch (error) {
    await request_.close().catch(() => undefined);

    // A bad signature is the sender's mistake; anything else is ours, and
    // a 5xx makes Stripe send the event again
    const isSignature = isSignatureError(error);

    (isSignature ? console.warn : console.error)(
      'Stripe webhook failed:',
      isSignature ? 'bad signature' : error,
    );

    return new Response(isSignature ? 'Invalid signature.' : 'Failed.', {
      status: isSignature ? 400 : 500,
    });
  }
}

export default {
  async fetch(request: Request, env: Env) {
    if (env.HYPERDRIVE != null) {
      process.env.POSTGRES_URL = env.HYPERDRIVE.connectionString;
      // Hyperdrive speaks TLS to the database itself: to the Worker it is local
      process.env.POSTGRES_SSL = 'false';
    }

    const url = new URL(request.url);
    const origin = request.headers.get('origin');

    if (!isCorsOriginAllowed(origin, process.env)) {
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
      if (await isOverLimit(request, env)) {
        return withHeaders(
          new Response('Too many requests.', { status: 429 }),
          origin,
          [],
        );
      }

      // One set of database connections for the whole request, closed once the
      // response is made (nothing streams)
      const request_ = createRequestServices();

      try {
        return await handleTrpc(request, origin, request_);
      } finally {
        await request_.close().catch(() => undefined);
      }
    }

    if (isWebSocket && isMultiStepEndpoint(url.pathname)) {
      if (await isOverLimit(request, env)) {
        return new Response('Too many requests.', { status: 429 });
      }

      return handleMultiStep(request, url.pathname);
    }

    // Monitors send HEAD or GET. Limited: each call opens a database connection
    if (
      url.pathname === '/health' &&
      (request.method === 'GET' || request.method === 'HEAD')
    ) {
      if (await isOverLimit(request, env)) {
        return new Response('Too many requests.', { status: 429 });
      }

      return handleHealth();
    }

    if (url.pathname === '/csp-report' && request.method === 'POST') {
      return handleCspReport(request);
    }

    if (url.pathname === '/client-error' && request.method === 'POST') {
      if (await isOverLimit(request, env)) {
        return new Response('Too many requests.', { status: 429 });
      }

      return handleClientError(request);
    }

    if (url.pathname === '/stripe/webhook' && request.method === 'POST') {
      return handleStripeWebhook(request);
    }

    return new Response('Not found.', { status: 404 });
  },
};
