import { inject, type InjectionKey } from 'vue';

// `inject(key)` answers `undefined` outside its provider, and the `!` that
// usually follows hides that: the error then shows up far from the cause, as a
// property read of `undefined`. This one fails right there, naming the key.
export function injectStrict<T>(key: InjectionKey<T> | string): T {
  const value = inject<T | undefined>(key, undefined);

  if (value === undefined) {
    throw new Error(`Nothing provides "${String(key)}" here`);
  }

  return value;
}
