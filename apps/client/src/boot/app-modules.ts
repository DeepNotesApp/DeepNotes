import { ClientSocket } from '@stdlib/misc';
import { initAppRuntime, sessionReady } from 'src/core/app-runtime';
import { appRuntime } from 'src/core/app-runtime-state';
import { appStorages } from 'src/core/app-storages';
import { watchResume } from 'src/core/resume';
import { getCookie } from 'src/shared/utils/cookies';
import { mainLogger } from 'src/shared/utils/logger';

// The editor stack (tiptap, prosemirror, syncedstore: about 0.6 MB gzipped) and
// the realtime connection are only needed once a page of the app is open, not
// on the public pages (where the connection was refused anyway for visitors who
// are not logged in), so the router starts them before the first non-public
// route instead of at boot.

// Pages that never touch the realtime client or the editor for a visitor who
// is not logged in. Everything else (login, account, pages, the 404...) is
// treated as needing them: the safe direction to be wrong in. /pricing is not
// here: it reads the user's plan through the realtime client.
//
// A logged-in user needs them on every page: the header shows their name,
// decrypted through the realtime client (see needsAppModules).
const PUBLIC_PREFIXES = [
  '/articles',
  '/compare',
  '/limits',
  '/download',
  '/whitepaper',
  '/privacy-policy',
  '/terms-of-service',
];

export function isPublicPath(path: string): boolean {
  return (
    path === '/' ||
    PUBLIC_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`),
    )
  );
}

export function needsAppModules(path: string, loggedIn: boolean): boolean {
  return loggedIn || !isPublicPath(path);
}

// What auth.client sets as authStore().loggedIn. Also used before that boot
// ran, so it only reads storage.
export function isLoggedInHint(): boolean {
  return (
    getCookie('loggedIn') === 'true' ||
    appStorages.current.getItem('loggedIn') === 'true'
  );
}

let loading: Promise<unknown> | undefined;

export function loadAppModules(): Promise<unknown> {
  // All of it is in place before the first page is built
  loading ??= Promise.all([
    initAppRuntime(),
    readySodium(),
    import('src/features/text-editor/syncedstore'),
    import('src/features/text-editor/tiptap'),
  ]).then(() => {
    appRuntime.realtime.connect();

    watchResume({
      document,
      window,
      now: Date.now,
      onResume: (resume) => {
        // Also when no socket reconnects: requests need a live token too
        sessionReady().catch((error) => mainLogger.sub('resume').error(error));

        ClientSocket().wake(resume);
      },
    });
  });

  // A failed download (offline, a deploy replaced the files) must not poison
  // every later navigation: the next one tries again
  loading.catch(() => {
    loading = undefined;
  });

  return loading;
}

// Stripe's script only helps its fraud detection where a payment can start.
// Loading it on every page cost the home page a third-party cookie and about
// 0.3 MB of JavaScript that nothing there uses. Checkout itself is hosted by
// Stripe, so nothing waits for this script.
const STRIPE_PREFIXES = ['/pricing', '/account', '/subscribed'];

let stripeRequested = false;

export function loadStripeNear(path: string) {
  if (
    stripeRequested ||
    !STRIPE_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`),
    )
  ) {
    return;
  }

  stripeRequested = true;

  const load = () => void import('@stripe/stripe-js');

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(load);
  } else {
    setTimeout(load, 2000);
  }
}

// The crypto library compiles about 1 MB of WebAssembly: not for visitors who
// only read public pages.
export async function readySodium() {
  await (
    await import('libsodium-wrappers-sumo')
  ).default.ready;
}
