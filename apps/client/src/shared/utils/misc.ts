import { FREE_PAGES_USED_MESSAGE, PRO_REQUIRED_MESSAGE } from '@deeplib/misc';
import type { ResizeListener } from '@stdlib/misc';
import {
  isNumeric,
  observeResize,
  splitStr,
  unobserveResize,
} from '@stdlib/misc';
import { pull } from 'lodash';
import { nanoid } from 'nanoid';
import { showToast } from 'src/shared/ui/toast';
import { errorMessage } from 'src/shared/utils/error-message';
import { mainLogger } from 'src/shared/utils/logger';
import { isApple } from 'src/shared/utils/platform';
import { nextTick, onBeforeUnmount, onMounted } from 'vue';

const needsBetterPlan = (message: string) =>
  message === PRO_REQUIRED_MESSAGE || message === FREE_PAGES_USED_MESSAGE;

export function handleError(error: unknown, logger = mainLogger) {
  if (error == null) {
    return;
  }

  const message = errorMessage(error);

  showToast({
    message,
    type: 'negative',
    ...(needsBetterPlan(message) && {
      timeout: 10000,
      actions: [
        {
          label: 'See plans',
          handler: () => window.open(multiModePath('/pricing'), '_blank'),
        },
      ],
    }),
  });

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
  if (modifiers.includes('Control') && isApple()) {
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
  return isApple() ? 'Cmd' : 'Ctrl';
}
export function getAltKeyName() {
  return isApple() ? 'Option' : 'Alt';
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
