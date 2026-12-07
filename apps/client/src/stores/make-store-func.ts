import type { Pinia } from 'pinia';
import { getCurrentInstance } from 'vue';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
export function makeStoreFunc<T extends (...args: any[]) => any>(
  storeDefinition: T,
) {
  let _store: ReturnType<T>;

  return (pinia?: Pinia): ReturnType<T> => {
    if (_store != null) {
      return _store;
    }

    let store: ReturnType<T> | undefined;

    if (pinia != null) {
      store = storeDefinition(pinia);
    }

    if (store == null) {
      const pinia =
        getCurrentInstance()?.appContext.app.config.globalProperties.$pinia;

      if (pinia != null) {
        store = storeDefinition(pinia);
      }
    }

    if (store == null) {
      store = storeDefinition();
    }

    if (store == null) {
      throw new Error(
        'You must provide the Pinia instance on server side code.',
      );
    }

    if (process.env.CLIENT) {
      _store = store;
    }

    return store;
  };
}
