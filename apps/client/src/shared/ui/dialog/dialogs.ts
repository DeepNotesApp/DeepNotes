// Opens dialogs from code: a component of ours, a yes/no question, or a
// question with one field. `DialogHost.vue` draws what is open, once, in
// App.vue.
import type { Component } from 'vue';

import ConfirmDialog from './ConfirmDialog.vue';
import PromptDialog from './PromptDialog.vue';
import { createDialogs } from './stack';

export const dialogs = createDialogs();

export const openDialog = dialogs.open;

/**
 * Like `openDialog`, for the answer. Cancelling rejects with nothing, which
 * `handleError` takes as "the user changed their mind".
 */
export function askDialog<T>(
  component: Component,
  props?: Record<string, unknown>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    openDialog(component, props)
      .onOk(resolve)
      .onCancel(() => reject());
  });
}

export interface ConfirmOptions {
  title: string;
  /** Plain text: a `\n` starts a new line. */
  message: string;
  /** What its button does, in a word or two: "Leave group", not "Yes" */
  confirm: string;
  /** It cannot be undone: the button is red, and "Cancel" has the focus */
  danger?: boolean;
}

/** Asks before doing something. Cancelling rejects as `askDialog` does. */
export const confirmDialog = (options: ConfirmOptions) =>
  askDialog<void>(ConfirmDialog, { ...options });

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
export const promptDialog = (options: PromptOptions) =>
  askDialog<string>(PromptDialog, { ...options });
