import { mainLogger } from 'src/shared/utils/logger';

import { defineBoot } from '#q-app/wrappers';

// Registers the service worker (public/sw.js) in production builds only: in dev
// a worker would get in the way of hot reloading and cached navigations.
export default defineBoot(() => {
  if (!process.env.PROD || process.env.DEV || !('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch((error) => {
        mainLogger.sub('pwa.client.ts').error('Service worker: %o', error);
      });
  });
});
