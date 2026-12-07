import {
  getSessionId,
  isAccessTokenLapsed,
  isOriginAllowed,
} from '@deeplib/workers/auth';

export { RealtimeHub } from './hub';

interface Env {
  REALTIME_HUB: DurableObjectNamespace;
  ACCESS_SECRET: string;
  // How many Durable Objects share the connections (see wrangler.jsonc)
  REALTIME_SHARDS?: string;
  // Where Durable Objects are created, close to the database (for example "weur")
  DO_LOCATION_HINT?: string;
  USER_EMAIL_ENCRYPTION_KEY: string;
  USER_EMAIL_SECRET: string;
  // Origins of the web client, separated by commas. Unset accepts any.
  ALLOWED_ORIGINS?: string;
}

function hash(text: string) {
  let value = 0;

  for (let i = 0; i < text.length; i++) {
    value = (Math.imul(value, 31) + text.charCodeAt(i)) | 0;
  }

  return Math.abs(value);
}

// Without these the data layer would answer with empty values instead of failing
const REQUIRED_SECRETS = [
  'ACCESS_SECRET',
  'USER_EMAIL_ENCRYPTION_KEY',
  'USER_EMAIL_SECRET',
] as const;

export default {
  async fetch(request: Request, env: Env) {
    const settings = env as unknown as Record<string, string | undefined>;

    const missing: string[] = REQUIRED_SECRETS.filter(
      (name) => !settings[name],
    );

    if (!settings.POSTGRES_URL && !settings.POSTGRES_HOST) {
      missing.push('POSTGRES_URL');
    }

    if (missing.length > 0) {
      console.error(`Missing settings: ${missing.join(', ')}`);

      return new Response('Misconfigured.', { status: 500 });
    }

    if (request.headers.get('upgrade') !== 'websocket') {
      return new Response('Okay');
    }

    if (!isOriginAllowed(request, env.ALLOWED_ORIGINS)) {
      return new Response('Origin not allowed.', { status: 403 });
    }

    if (isAccessTokenLapsed(request, env.ACCESS_SECRET)) {
      return new Response('Access token expired.', { status: 401 });
    }

    const sessionId = getSessionId(request, env.ACCESS_SECRET);

    // Whatever the client sent in this header is replaced here
    const headers = new Headers(request.headers);
    headers.delete('x-realtime-session-id');

    if (sessionId != null) {
      headers.set('x-realtime-session-id', sessionId);
    }

    const shards = Math.max(1, parseInt(env.REALTIME_SHARDS ?? '1') || 1);

    // A session always lands on the same hub. Visitors without one are spread
    // at random.
    const shard = hash(sessionId ?? String(Math.random())) % shards;

    const hub = env.REALTIME_HUB.get(
      env.REALTIME_HUB.idFromName(`hub:${shard}`),
      env.DO_LOCATION_HINT
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Cloudflare types the hint as a closed list
          { locationHint: env.DO_LOCATION_HINT as any }
        : undefined,
    );

    return hub.fetch(new Request(request, { headers }));
  },
};
