import type { SmartComputed } from './smart-computed';
import { createSmartComputed } from './smart-computed';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic over every type: `unknown` would reject callers
export function createSmartComputedDict<K = string, V = any, S = V>(params: {
  get: (key: K) => V | Promise<V>;
  set?: (key: K, value: S) => void;
  initialValue?: V;
  defaultValue?: V;
}): (key: K) => SmartComputed<V, S> {
  const { set } = params;
  const dict = new Map<K, SmartComputed<V, S>>();

  return (key) => {
    let smartComputed = dict.get(key);

    if (smartComputed == null) {
      smartComputed = createSmartComputed({
        ...params,

        get: () => params.get(key),
        set: set == null ? undefined : (value) => set(key, value),
      });

      dict.set(key, smartComputed);
    }

    return smartComputed;
  };
}
