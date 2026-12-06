import { isPromiseLike } from '@stdlib/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

/**
 * `T` is what is read; `S` is what a write takes, which is `T` unless `set`
 * says otherwise (a name is read as `{ text, status }` and written as text).
 */
export function createSmartComputed<T, S = T>(params: {
  get: () => T | Promise<T>;
  set?: (value: S, valueRef: Ref<T>) => void;
  initialValue?: T;
  defaultValue?: T;
}) {
  const valueRef = ref(params.initialValue) as Ref<T>;

  let counter = 0;

  let currentPromise: Promise<T> | undefined;

  const asyncComputed = computed(async () => {
    const counterAtBeginning = ++counter;

    if ('defaultValue' in params) {
      valueRef.value = params.defaultValue as T;
    }

    const result = params.get();

    if (!isPromiseLike(result)) {
      valueRef.value = result;

      return result;
    }

    currentPromise = result;

    let promiseResult = await currentPromise;

    if (counterAtBeginning === counter) {
      valueRef.value = promiseResult;

      currentPromise = undefined;
    }

    while (currentPromise != null) {
      promiseResult = await currentPromise;
    }

    return promiseResult;
  });

  return {
    getAsync: () => asyncComputed.value,

    get: (): T => {
      void asyncComputed.value;

      return valueRef.value;
    },
    set: (value: S) => {
      if (params.set != null) {
        return params.set(value, valueRef);
      } else {
        // Without a `set`, a write replaces the value: `S` is `T` then
        return (valueRef.value = value as unknown as T);
      }
    },
  };
}

export type SmartComputed<T, S = T> = ReturnType<
  typeof createSmartComputed<T, S>
>;
