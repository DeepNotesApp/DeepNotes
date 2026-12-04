// The editor stack (tiptap, prosemirror, syncedstore: about 0.6 MB gzipped) and
// the realtime connection are only needed once a page of the app is open, not
// on the public pages (where the connection was refused anyway for visitors who
// are not logged in), so the router starts them before the first non-public
// route instead of at boot.

// Public pages never use the editor. Everything else (login, account, pages,
// the 404...) is treated as needing it: the safe direction to be wrong in.
const PUBLIC_PREFIXES = [
  '/pricing',
  '/help',
  '/articles',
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

let loading: Promise<unknown> | undefined;

export function loadAppModules(): Promise<unknown> {
  // Order matters: tiptap.client reads what syncedstore/prosemirror patch
  loading ??= Promise.all([
    import('src/boot/syncedstore.client'),
    import('src/boot/prosemirror.client'),
    import('src/boot/tiptap.client'),
  ]).then(() => {
    // Nothing sends realtime commands before this: a command sent while the
    // client was never connected would be dropped
    internals.realtime.connect();
  });

  // A failed download (offline, a deploy replaced the files) must not poison
  // every later navigation: the next one tries again
  loading.catch(() => {
    loading = undefined;
  });

  return loading;
}
