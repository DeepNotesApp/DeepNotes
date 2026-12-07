import {
  getSessionId,
  isAccessTokenLapsed,
  isOriginAllowed,
} from '@deeplib/workers/auth';

export { CollabRoom } from './room';

interface Env {
  COLLAB_ROOM: DurableObjectNamespace;
  ACCESS_SECRET: string;
  // Where Durable Objects are created, close to the database (for example "weur")
  DO_LOCATION_HINT?: string;
  // Origins of the web client, separated by commas. Unset accepts any.
  ALLOWED_ORIGINS?: string;
}

// The name of a room is "page:" and a page ID (21 URL-safe characters)
const ROOM_PATH = /^\/page:([A-Za-z0-9_-]{21})$/;

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const match = ROOM_PATH.exec(url.pathname);

    if (match == null) {
      return new Response('Okay');
    }

    if (request.headers.get('upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket.', { status: 426 });
    }

    if (!isOriginAllowed(request, env.ALLOWED_ORIGINS)) {
      return new Response('Origin not allowed.', { status: 403 });
    }

    if (isAccessTokenLapsed(request, env.ACCESS_SECRET)) {
      return new Response('Access token expired.', { status: 401 });
    }

    const pageId = match[1];

    const room = env.COLLAB_ROOM.get(
      env.COLLAB_ROOM.idFromName(pageId),
      env.DO_LOCATION_HINT
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Cloudflare types the hint as a closed list
          { locationHint: env.DO_LOCATION_HINT as any }
        : undefined,
    );

    // Whatever the client sent in these headers is replaced here
    const headers = new Headers(request.headers);
    headers.set('x-collab-page-id', pageId);
    headers.delete('x-collab-session-id');

    const sessionId = getSessionId(request, env.ACCESS_SECRET);

    if (sessionId != null) {
      headers.set('x-collab-session-id', sessionId);
    }

    return room.fetch(new Request(request, { headers }));
  },
};
