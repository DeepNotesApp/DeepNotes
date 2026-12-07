import { describe, expect, it, vi } from 'vitest';

import { STALE_AFTER_MS, watchResume } from '../src/core/resume';

function setup() {
  const document = Object.assign(new EventTarget(), {
    visibilityState: 'visible' as DocumentVisibilityState,
  });
  const window = new EventTarget();
  const onResume = vi.fn();
  let now = 0;

  watchResume({ document, window, now: () => now, onResume });

  const show = (visibilityState: DocumentVisibilityState) => {
    document.visibilityState = visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
  };

  return {
    window,
    onResume,
    away(ms: number) {
      show('hidden');
      now += ms;
      show('visible');
    },
  };
}

const pageShow = (persisted: boolean) =>
  Object.assign(new Event('pageshow'), { persisted });

describe('watchResume', () => {
  it('trusts connections after a short absence only', () => {
    const { away, onResume } = setup();

    away(STALE_AFTER_MS - 1);
    expect(onResume).toHaveBeenLastCalledWith({ stale: false });

    away(STALE_AFTER_MS);
    expect(onResume).toHaveBeenLastCalledWith({ stale: true });
  });

  it('counts a restored page and a network back as stale', () => {
    const { window, onResume } = setup();

    window.dispatchEvent(pageShow(false));
    expect(onResume).not.toHaveBeenCalled();

    window.dispatchEvent(pageShow(true));
    window.dispatchEvent(new Event('online'));
    expect(onResume.mock.calls).toEqual([[{ stale: true }], [{ stale: true }]]);
  });
});
