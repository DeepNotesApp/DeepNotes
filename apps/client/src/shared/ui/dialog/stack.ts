// The dialogs that are open, one over the other, and what each was answered.
// It knows nothing of how they look.
import type { Component } from 'vue';
import { markRaw, ref, shallowReactive } from 'vue';

import type { DialogController } from './controller';

export interface DialogHandle {
  /** `value` is what the dialog was answered with. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each dialog decides its answer
  onOk(callback: (value: any) => unknown): DialogHandle;
  onCancel(callback: () => unknown): DialogHandle;
  /** It is gone, however it was answered. */
  onDismiss(callback: () => unknown): DialogHandle;
}

export interface DialogEntry {
  id: number;
  component: Component;
  props: Record<string, unknown>;
  controller: DialogController;
}

/** What has the focus and, when that is a row of a menu, the menu's button. */
function focusedElements(): HTMLElement[] {
  const focused = globalThis.document?.activeElement as HTMLElement | null;

  if (focused == null) {
    return [];
  }

  // The menu is about to go away, and its row with it
  const menu = focused.closest('[data-reka-popper-content-wrapper]')
    ?.firstElementChild;
  const trigger =
    menu?.id &&
    document.querySelector<HTMLElement>(
      `[aria-controls="${CSS.escape(menu.id)}"]`,
    );

  return trigger ? [focused, trigger] : [focused];
}

export function createDialogs() {
  const entries = shallowReactive<DialogEntry[]>([]);
  /** Of each dialog, what may get the focus back: the nearest that is left. */
  const focusTrails = new Map<number, HTMLElement[]>();

  let lastId = 0;

  /** Opens one of our dialog components (built on `CustomDialog`). */
  function open(
    component: Component,
    props: Record<string, unknown> = {},
  ): DialogHandle {
    const id = ++lastId;
    const isOpen = ref(true);

    const okCallbacks: ((value: unknown) => unknown)[] = [];
    const cancelCallbacks: (() => unknown)[] = [];
    const dismissCallbacks: (() => unknown)[] = [];

    // What had the focus may be inside another dialog that closes first
    const below = entries.at(-1);
    const trail = [
      ...focusedElements(),
      ...((below != null && focusTrails.get(below.id)) || []),
    ];

    focusTrails.set(id, trail);

    // Only the first answer counts: a second click while it closes does not
    function answer(
      callbacks: ((value: unknown) => unknown)[],
      value?: unknown,
    ) {
      if (!isOpen.value) {
        return;
      }

      isOpen.value = false;

      for (const callback of callbacks) {
        callback(value);
      }
    }

    entries.push({
      id,
      component: markRaw(component),
      props,
      controller: {
        open: isOpen,
        ok: (value) => answer(okCallbacks, value),
        cancel: () => answer(cancelCallbacks),

        closed() {
          const index = entries.findIndex((entry) => entry.id === id);

          if (index < 0) {
            return;
          }

          entries.splice(index, 1);
          focusTrails.delete(id);

          for (const callback of dismissCallbacks) {
            callback();
          }
        },

        restoreFocus() {
          trail
            .find((elem) => elem.isConnected && elem !== document.body)
            ?.focus({ preventScroll: true });
        },
      },
    });

    const handle: DialogHandle = {
      onOk: (callback) => (okCallbacks.push(callback), handle),
      onCancel: (callback) => (cancelCallbacks.push(callback), handle),
      onDismiss: (callback) => (dismissCallbacks.push(callback), handle),
    };

    return handle;
  }

  return {
    entries: entries as readonly DialogEntry[],
    open,

    /** For when the page they were opened on is left. */
    cancelAll() {
      for (const entry of [...entries]) {
        entry.controller.cancel();
      }
    },
  };
}
