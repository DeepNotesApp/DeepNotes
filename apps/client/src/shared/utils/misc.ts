import type { ResizeListener } from '@stdlib/misc';
import {
  isNumeric,
  observeResize,
  splitStr,
  unobserveResize,
} from '@stdlib/misc';
import { pull } from 'lodash';
import { nanoid } from 'nanoid';
import type { Cookies } from 'quasar';
import type { QDialogOptions } from 'quasar';
import { errorMessage } from 'src/shared/utils/error-message';
import { $quasar } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';
import { nextTick, onBeforeUnmount, onMounted } from 'vue';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the library or the caller decides the type
export async function asyncDialog<T = any>(opts: QDialogOptions): Promise<T> {
  return new Promise((resolve, reject) => {
    $quasar()
      .dialog(opts)
      .onOk(async (output: T) => {
        resolve(output);
      })
      .onCancel(() => {
        reject();
      });
  });
}

export function handleError(error: unknown, logger = mainLogger) {
  if (error == null) {
    return;
  }

  $quasar().notify({ message: errorMessage(error), type: 'negative' });

  logger.error(error);
}

export function shouldRememberSession(local: Pick<Storage, 'getItem'>) {
  return local.getItem('rememberSession') === 'true';
}

export function isCtrlDown(event: KeyboardEvent | MouseEvent) {
  return event.ctrlKey || event.metaKey;
}

const _modifiers = ['Alt', 'Control', 'Meta', 'Shift'] as const;
export function modsMatch(
  event: KeyboardEvent | MouseEvent,
  modifiers: (typeof _modifiers)[number][],
) {
  if (modifiers.includes('Control') && $quasar().platform.is.mac) {
    // A copy: the caller's array (a key map is shared) stays as it was
    modifiers = [...pull([...modifiers], 'Control'), 'Meta'];
  }

  for (const modifier of _modifiers) {
    if (modifiers.includes(modifier) !== event.getModifierState(modifier)) {
      return false;
    }
  }

  return true;
}
export function getCtrlKeyName() {
  return $quasar().platform.is.mac ? 'Cmd' : 'Ctrl';
}
export function getAltKeyName() {
  return $quasar().platform.is.mac ? 'Option' : 'Alt';
}

export function sizeToCSS(size: string): string {
  if (isNumeric(size)) {
    return `${size}px`;
  } else {
    return 'auto';
  }
}

export function getNameInitials(name: string): string {
  const nameParts = splitStr(name.trim(), ' ');

  let initials = nameParts[0].substring(0, 1).toUpperCase();

  if (nameParts.length > 1) {
    initials += nameParts[nameParts.length - 1].substring(0, 1).toUpperCase();
  }

  return initials;
}

export function multiModePath(path: string) {
  if (process.env.MODE === 'ssr' || process.env.VUE_ROUTER_MODE === 'history') {
    return path;
  } else {
    return `?rand=${nanoid()}#${path}`;
  }
}

export function useResizeObserver(
  elemFunc: () => Element | undefined | PromiseLike<Element | undefined>,
  listener: ResizeListener,
) {
  let elem: Element | undefined;
  let unmounted = false;

  onMounted(async () => {
    const found = await elemFunc();

    // The component may have gone while the element was being waited for
    if (found == null || unmounted) {
      return;
    }

    elem = found;

    observeResize(elem, listener);
  });
  onBeforeUnmount(() => {
    unmounted = true;

    if (elem != null) {
      unobserveResize(elem, listener);
    }
  });
}

export function getRequestConfig(cookies: Cookies | undefined) {
  return process.env.SERVER
    ? {
        headers: {
          cookie: Object.entries(cookies?.getAll())
            .map(([name, value]) => `${name}=${value}`)
            .join(';'),
        },
      }
    : undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the library or the caller decides the type
export function debounceTick(func: () => any) {
  let scheduled = false;

  return () => {
    if (scheduled) {
      return;
    }

    scheduled = true;

    void nextTick(() => {
      scheduled = false;

      func();
    });
  };
}

export function createDoubleClickChecker() {
  let doubleClick = false;

  const pos = { x: 0, y: 0 };

  return (event: MouseEvent) => {
    if (doubleClick) {
      doubleClick = false;

      if (
        Math.sqrt(
          Math.pow(event.clientX - pos.x, 2) +
            Math.pow(event.clientY - pos.y, 2),
        ) <= 24
      ) {
        return true;
      }
    } else {
      doubleClick = true;

      pos.x = event.clientX;
      pos.y = event.clientY;

      setTimeout(() => {
        doubleClick = false;
      }, 250);
    }
  };
}
