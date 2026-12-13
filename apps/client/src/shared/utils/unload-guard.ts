function keepTabOpen(event: BeforeUnloadEvent) {
  event.preventDefault();
  // What older browsers look at
  event.returnValue = true;
}

/**
 * Has the browser ask before the tab is closed, for as long as `set(true)`:
 * for whoever holds something that closing would lose.
 */
export function createUnloadGuard() {
  let guarding = false;

  return {
    set(needed: boolean) {
      if (typeof window === 'undefined' || needed === guarding) {
        return;
      }

      guarding = needed;

      window[needed ? 'addEventListener' : 'removeEventListener'](
        'beforeunload',
        keepTabOpen as EventListener,
      );
    },
  };
}
