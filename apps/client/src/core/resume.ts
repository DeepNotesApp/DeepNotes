/**
 * Tells when the app is back: shown again, restored by the browser, or online
 * again. A phone suspends a hidden app, whose timers stop and whose sockets die
 * without a word.
 */

/** Hidden this long, open connections are not trusted any more. */
export const STALE_AFTER_MS = 30_000;

export function watchResume(input: {
  document: Pick<Document, 'addEventListener' | 'visibilityState'>;
  window: Pick<Window, 'addEventListener'>;
  now: () => number;
  onResume: (resume: { stale: boolean }) => void;
}) {
  let hiddenAt: number | undefined;

  input.document.addEventListener('visibilitychange', () => {
    if (input.document.visibilityState === 'hidden') {
      hiddenAt ??= input.now();
      return;
    }

    const stale = hiddenAt != null && input.now() - hiddenAt >= STALE_AFTER_MS;

    hiddenAt = undefined;

    input.onResume({ stale });
  });

  input.window.addEventListener('pageshow', (event) => {
    // The first showing is not a return
    if ((event as PageTransitionEvent).persisted) {
      input.onResume({ stale: true });
    }
  });

  input.window.addEventListener('online', () =>
    input.onResume({ stale: true }),
  );
}
