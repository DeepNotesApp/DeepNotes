// DeepNotes service worker. It makes the app installable and shows a page when
// a navigation fails because the device is offline. It deliberately caches
// nothing else: the notes are end-to-end encrypted and synced in realtime, so a
// stale copy of the app or of any API answer would do more harm than good
// (hashed /assets files are already cached by the browser, see public/_headers).
// It only looks at same-origin page navigations; API, realtime and collab
// servers, uploads and everything else go straight to the network untouched.
const CACHE = 'offline-v1';
const OFFLINE_URL = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(OFFLINE_URL, { cache: 'reload' });

      if (!response.ok) throw new Error(`offline page: ${response.status}`);

      // A redirected response cannot answer a navigation: store a clean copy
      const clean = response.redirected
        ? new Response(await response.blob(), {
            headers: response.headers,
          })
        : response;

      await (await caches.open(CACHE)).put(OFFLINE_URL, clean);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key !== CACHE) await caches.delete(key);
      }

      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      try {
        return await fetch(request);
      } catch {
        // Only a network failure gets here: HTTP errors are real answers
        return (await caches.match(OFFLINE_URL)) ?? Response.error();
      }
    })(),
  );
});
