import type { AppRouter } from '@deepnotes/app-server/src/trpc/router';
import { createTRPCProxyClient, httpLink } from '@trpc/client';
import superjson from 'superjson';

// The session lives in cookies the server sets: the browser sends them along
// (the server-side render of the public pages has none, and needs none)
export const trpcClient = createTRPCProxyClient<AppRouter>({
  transformer: superjson,

  links: [
    httpLink({
      url: process.env.APP_SERVER_URL,

      fetch: (url, options) =>
        fetch(url, { ...options, credentials: 'include' }),
    }),
  ],
});
