import { createComputedDict } from '@stdlib/vue';
import { isObject } from 'lodash';

type Plain = Record<string, unknown>;

function _isSlimmableObject(
  key: PropertyKey,
  value: unknown,
  defaults: object | undefined,
): boolean {
  return (
    defaults != null &&
    key in defaults &&
    key !== 'value' &&
    key !== 'label' &&
    key !== 'pos' &&
    isObject(value) &&
    !('push' in value)
  );
}

export function makeSlim<T extends object>(root: T, defaults: T): T {
  // Walked by key, as plain data
  const data = root as Record<string, unknown>;
  const defaultData = defaults as Record<string, unknown> | undefined;

  for (const [key, value] of Object.entries(data)) {
    const defaultValue = defaultData?.[key];

    if (value === defaultValue) {
      delete data[key];
    } else if (
      _isSlimmableObject(key, value, defaults) &&
      isObject(value) &&
      isObject(defaultValue)
    ) {
      makeSlim(value, defaultValue);

      if (Object.keys(value).length === 0) {
        delete data[key];
      }
    }
  }

  return root;
}

// Where a wrapped object sits in the root: the root has no parent, every other
// one has its parent and the key it is stored under
type RootAux = { prev?: undefined; key?: undefined; value?: Plain | null };
type ChildAux = { prev: WrapSlimAux; key: string; value?: Plain | null };
type WrapSlimAux = RootAux | ChildAux;

export function wrapSlim<T extends object>(
  root: T,
  defaults: object | undefined,
  aux: WrapSlimAux = { value: root as Plain },
): T {
  // Walked by key, as plain data
  const data = root as Plain;
  const defaultData = defaults as Plain | undefined;

  const computedDict = createComputedDict<keyof T>({
    get: (key) => {
      const name = key as string;
      const value = data[name] ?? defaultData?.[name];

      if (!_isSlimmableObject(key, value, defaults)) {
        return value;
      }

      return wrapSlim(
        (value ?? {}) as object,
        defaultData?.[name] as object | undefined,
        { prev: aux, key: name, value: data[name] as Plain | undefined },
      );
    },
    set: (key: keyof T, value: unknown) => {
      const name = key as string;

      if (value === defaultData?.[name]) {
        if (aux.value == null) {
          return true;
        }

        if (!(name in aux.value)) {
          return true;
        }

        delete aux.value[name];

        let curr: WrapSlimAux = aux;

        while (
          curr.prev != null &&
          Object.keys(curr.value ?? {}).length === 0
        ) {
          curr.value = null;

          delete curr.prev.value?.[curr.key];

          curr = curr.prev;
        }
      } else {
        if (aux.value == null) {
          // Backward loop

          // The wrapped objects that do not exist yet, the nearest one first
          const missing: ChildAux[] = [];

          let curr: WrapSlimAux = aux;

          while (curr.prev != null) {
            const prev: WrapSlimAux = curr.prev;

            if (prev.value != null && curr.key in prev.value) {
              break;
            }

            missing.push(curr);

            curr = prev;
          }

          // Forward loop: create them from the farthest one

          for (let i = missing.length - 1; i >= 0; i--) {
            const { prev, key } = missing[i];

            const parent = (prev.value ??= {});

            parent[key] = {};
            // Read back: a shared document keeps its own copy
            missing[i].value = parent[key] as Plain;
          }
        }

        (aux.value ??= {})[name] = value;
      }
    },
  });

  return new Proxy((defaults ?? root) as T, {
    get(_, prop) {
      return computedDict(prop as keyof T).value;
    },
    getOwnPropertyDescriptor(target, prop) {
      return Reflect.getOwnPropertyDescriptor(target, prop);
    },
    has(target, prop) {
      return Reflect.has(target, prop);
    },
    ownKeys(target) {
      return Reflect.ownKeys(target);
    },
    set(_, prop, value) {
      computedDict(prop as keyof T).value = value;

      return true;
    },
  });
}
