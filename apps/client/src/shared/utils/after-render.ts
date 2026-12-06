/**
 * Runs `callback` once the views have had time to render what just changed:
 * Vue flushes its updates in a microtask, and the second timeout leaves room
 * for the layout that follows.
 *
 * Timeouts rather than `requestAnimationFrame`: a page opened in a background
 * tab never gets a frame, and would wait forever.
 */
export function afterRender(callback: () => void) {
  setTimeout(() => {
    setTimeout(callback);
  });
}

/** `afterRender` as something to `await`. */
export function nextRender(): Promise<void> {
  return new Promise((resolve) => afterRender(resolve));
}
