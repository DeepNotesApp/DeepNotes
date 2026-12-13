/* eslint-disable @typescript-eslint/no-explicit-any -- generic over every type: `unknown` would reject callers */
import type { KeyType, Merge } from './typescript';

export function negateProp<T extends Record<any, any>>(obj: T, key: keyof T) {
  // @ts-expect-error `obj[key]` is not known to be a boolean here
  obj[key] = !obj[key];
}

export function isNumeric(n: unknown): n is number {
  return !isNaN(parseFloat(String(n))) && isFinite(Number(n));
}

export function sleep(ms = 0): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Runs `func` on the first call and returns its result from then on. A call
 * that throws counts as not having run: the next one tries again, instead of
 * answering `initialResult` as if it had worked.
 */
export function once<T extends (this: any, ...args: any[]) => unknown>(
  func: T,
  initialResult?: unknown,
): T {
  let called = false;
  let result = initialResult;

  return function (this: unknown, ...args: any[]) {
    if (!called) {
      result = func.apply(this, args);
      called = true;
    }

    return result;
  } as unknown as T;
}

export function coalesce<T>(...args: T[]) {
  for (const arg of args) {
    if (arg != null) {
      return arg;
    }
  }
}

// `Object.keys`, `entries` and `fromEntries` are typed as plain strings: these
// helpers are the one place that says what the keys of a typed object are.
export function objKeys<T extends object>(obj: T): Extract<keyof T, string>[] {
  return Object.keys(obj) as Extract<keyof T, string>[];
}
export function objValues<T extends object>(obj: T): T[keyof T][] {
  return Object.values(obj);
}
export function objEntries<V extends T[keyof T], T extends object = any>(
  obj: T,
): [Extract<keyof T, string>, V][] {
  return Object.entries(obj) as [Extract<keyof T, string>, V][];
}
export function objFromEntries<
  E extends [KeyType, any][],
  K extends E[number][0],
  V extends E[number][1],
>(entries: E): Record<K, V> {
  return Object.fromEntries(entries) as Record<K, V>;
}

export function isPromiseLike(value: unknown): value is PromiseLike<any> {
  return (
    value != null &&
    typeof value === 'object' &&
    'then' in value &&
    typeof value.then === 'function'
  );
}

export function merge<A extends object[]>(...a: [...A]) {
  return Object.assign({}, ...a) as Merge<A>;
}

export function iif(condition: unknown, a: unknown, b?: unknown): unknown {
  return condition ? a : b;
}

export function isPrimitive(value: unknown) {
  return value !== Object(value);
}
