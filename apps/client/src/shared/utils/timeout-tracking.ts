/**
 * Lets code ask "was I called from a `setTimeout` callback?". The page's
 * awareness (cursor, selection) changes inside timeouts all the time, as the
 * UI settles after a render, and those must not be sent to other users.
 *
 * It works by wrapping `setTimeout`, so it only applies once
 * `trackTimeouts()` has run (the `timeout-tracking.client` boot file does it).
 */
let withinTimeout = false;

type Target = { setTimeout: typeof globalThis.setTimeout };

const installed = new WeakSet<object>();

export function trackTimeouts(target: Target = globalThis as Target) {
  if (installed.has(target)) {
    return;
  }

  installed.add(target);

  const original = target.setTimeout;

  target.setTimeout = ((
    callback: (...args: any[]) => void,
    ms?: number,
    ...args: any[]
  ) =>
    original(() => {
      withinTimeout = true;

      try {
        callback(...args);
      } finally {
        withinTimeout = false;
      }
    }, ms)) as typeof globalThis.setTimeout;
}

export function isWithinTimeout() {
  return withinTimeout;
}
