// Opens dialogs from code: a component of ours, a yes/no question, or a
// question with one field. The only place that knows what draws them.
import { $quasar } from 'src/shared/utils/helpers';
import type { Component } from 'vue';

export interface DialogHandle {
  /** `value` is what the dialog was answered with. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each dialog decides its answer
  onOk(callback: (value: any) => unknown): DialogHandle;
  onCancel(callback: () => unknown): DialogHandle;
  /** It is gone, however it was answered. */
  onDismiss(callback: () => unknown): DialogHandle;
}

/** Opens one of our dialog components (built on `CustomDialog`). */
export function openDialog(
  component: Component,
  props?: Record<string, unknown>,
): DialogHandle {
  return $quasar().dialog({ component, componentProps: props });
}

function answerOf<T>(dialog: DialogHandle): Promise<T> {
  return new Promise((resolve, reject) => {
    dialog.onOk(resolve).onCancel(() => reject());
  });
}

/**
 * Like `openDialog`, for the answer. Cancelling rejects with nothing, which
 * `handleError` takes as "the user changed their mind".
 */
export function askDialog<T>(
  component: Component,
  props?: Record<string, unknown>,
): Promise<T> {
  return answerOf<T>(openDialog(component, props));
}

export interface ConfirmOptions {
  title: string;
  /** Plain text: a `\n` starts a new line. */
  message: string;
}

/** Asks yes or no. "No" has the focus, and rejects as `askDialog` does. */
export function confirmDialog({
  title,
  message,
}: ConfirmOptions): Promise<void> {
  return answerOf(
    $quasar().dialog({
      title,
      message,
      class: 'whitespace-pre-line',
      focus: 'cancel',
      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    }),
  );
}

export interface PromptOptions {
  title: string;
  /** Plain text: a `\n` starts a new line. */
  message: string;
  type?: 'text' | 'password' | 'url';
  autocomplete?: string;
  inputmode?: 'numeric';
  maxlength?: number;
}

/** Asks for one value. Cancelling rejects as in `askDialog`. */
export function promptDialog({
  title,
  message,
  type = 'text',
  ...field
}: PromptOptions): Promise<string> {
  return answerOf(
    $quasar().dialog({
      title,
      message,
      class: 'whitespace-pre-line',
      color: 'primary',
      style: { maxWidth: '350px' },
      prompt: { type, model: '', filled: true, ...field },
      cancel: true,
    }),
  );
}
