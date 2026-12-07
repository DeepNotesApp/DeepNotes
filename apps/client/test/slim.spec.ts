import { describe, expect, it } from 'vitest';
import { reactive } from 'vue';

import { makeSlim, wrapSlim } from '../src/features/canvas/slim';

const defaults = {
  x: 1,
  container: { enabled: false, spatial: false },
};

describe('slim data', () => {
  it('reads the defaults for what is not stored, and follows later changes', () => {
    // If the shared packages ran on a second copy of Vue, these computeds
    // would not see changes to the data and these reads would go stale
    const stored: any = reactive({});
    const slim = wrapSlim(stored, defaults);

    expect(slim.x).toBe(1);
    expect(slim.container.enabled).toBe(false);

    stored.x = 5;

    expect(slim.x).toBe(5);
  });

  it('stores a section only once one of its values leaves the default', () => {
    const stored: any = reactive({});
    const slim = wrapSlim(stored, defaults);

    expect(slim.container.enabled).toBe(false);

    slim.container.enabled = true;

    expect(stored.container).toEqual({ enabled: true });
    expect(slim.container.enabled).toBe(true);
    expect(slim.container.spatial).toBe(false);
  });

  it('writes into what the store kept, not into what it was handed', () => {
    // A shared document keeps its own copy of an object put into it
    const copying = (target: any): any =>
      new Proxy(target, {
        set: (_, key, value) =>
          Reflect.set(
            target,
            key,
            typeof value === 'object' ? copying({ ...value }) : value,
          ),
      });
    const stored = copying({});
    const slim = wrapSlim(stored, defaults);

    slim.container.enabled = true;

    expect(stored.container).toEqual({ enabled: true });
  });

  it('drops a section again when its values return to the default', () => {
    const stored: any = reactive({});
    const slim = wrapSlim(stored, defaults);

    slim.container.enabled = true;
    slim.container.enabled = false;

    expect(stored.container).toBeUndefined();
    expect(slim.container.enabled).toBe(false);
  });

  it('makeSlim removes the values equal to the defaults', () => {
    expect(
      makeSlim(
        { x: 1, container: { enabled: true, spatial: false } },
        defaults,
      ),
    ).toEqual({ container: { enabled: true } });
  });
});
