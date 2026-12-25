import type { InjectionKey, Ref } from 'vue';

/** What the dialog on screen tells whoever opened it. */
export interface DialogController {
  open: Readonly<Ref<boolean>>;
  /** Answers, and closes. */
  ok(value?: unknown): void;
  cancel(): void;
  /** Its closing animation is over. */
  closed(): void;
  /** Gives the focus back to what had it before. */
  restoreFocus(): void;
}

export const DIALOG_KEY: InjectionKey<DialogController> = Symbol('dialog');
