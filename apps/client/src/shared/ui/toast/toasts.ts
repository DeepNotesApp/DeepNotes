// The short messages at the bottom of the screen: what they are and how long
// they stay. `ToastHost.vue` draws them, once, in App.vue.
import { reactive } from 'vue';

export type ToastType = 'positive' | 'negative' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  tone?: 'positive' | 'negative';
  /** The toast closes either way. */
  handler?: () => unknown;
}

export interface ToastOptions {
  /** Plain text: a `\n` starts a new line. */
  message: string;
  /** A second, smaller line. */
  caption?: string;
  type?: ToastType;
  /** How long it stays, in milliseconds; 0 is until it is dismissed. */
  timeout?: number;
  actions?: ToastAction[];
  /** `false` keeps it apart from an equal one on screen. */
  group?: boolean;
}

export type UpdateToast = (changes: Partial<ToastOptions>) => void;

export interface Toast extends ToastOptions {
  readonly id: number;
  /** How many equal messages it stands for. */
  count: number;
}

export const DEFAULT_TOAST_TIMEOUT = 5000;

export function createToasts() {
  const items = reactive<Toast[]>([]);
  const timers = new Map<number, ReturnType<typeof setTimeout>>();

  let lastId = 0;

  function stopTimer(id: number) {
    clearTimeout(timers.get(id));
    timers.delete(id);
  }

  function startTimer(toast: Toast) {
    stopTimer(toast.id);

    const timeout = toast.timeout ?? DEFAULT_TOAST_TIMEOUT;

    if (timeout > 0) {
      timers.set(
        toast.id,
        setTimeout(() => dismiss(toast.id), timeout),
      );
    }
  }

  const find = (id: number) => items.find((toast) => toast.id === id);

  function dismiss(id: number) {
    stopTimer(id);

    const index = items.findIndex((toast) => toast.id === id);

    if (index >= 0) {
      items.splice(index, 1);
    }
  }

  /** Shows a message. What it returns changes it while it is on screen. */
  function show(options: ToastOptions): UpdateToast {
    // The same thing said again is counted, not stacked. One with actions is
    // never merged: its buttons act on what that message was about
    const same =
      options.group === false || options.actions != null
        ? undefined
        : items.find(
            (toast) =>
              toast.group !== false &&
              toast.actions == null &&
              toast.message === options.message &&
              toast.caption === options.caption &&
              toast.type === options.type,
          );

    if (same != null) {
      same.count++;
      startTimer(same);
    } else {
      items.push({ ...options, id: ++lastId, count: 1 });
      startTimer(items[items.length - 1]);
    }

    const id = same?.id ?? lastId;

    return (changes) => {
      const toast = find(id);

      if (toast != null) {
        Object.assign(toast, changes);
        startTimer(toast);
      }
    };
  }

  return {
    items: items as readonly Toast[],
    show,
    dismiss,

    /** While the pointer or the focus is on it, it does not leave. */
    hold: stopTimer,
    release(id: number) {
      const toast = find(id);

      if (toast != null) {
        startTimer(toast);
      }
    },
  };
}

export const toasts = createToasts();

export const showToast = toasts.show;
