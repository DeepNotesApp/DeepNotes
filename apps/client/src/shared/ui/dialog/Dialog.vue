<template>
  <DialogRoot
    :open="controller.open.value"
    @update:open="(open) => open || controller.cancel()"
  >
    <DialogPortal>
      <DialogOverlay
        class="dialog-overlay fixed inset-0 z-(--z-overlay) bg-[rgb(15_15_15/0.4)]"
      />

      <!-- Centers it, and keeps it within the screen -->
      <div
        class="pointer-events-none fixed inset-0 z-(--z-overlay) flex items-center justify-center p-4"
        :class="size === 'lg' && 'max-md:p-0'"
      >
        <DialogContent
          data-slot="dialog"
          data-density="compact"
          :aria-describedby="undefined"
          class="floating-surface pointer-events-auto isolate max-h-full rounded-lg border border-border bg-popover text-popover-foreground outline-none"
          :class="SIZES[size]"
          @open-auto-focus="onOpenAutoFocus"
          @close-auto-focus="onCloseAutoFocus"
          @interact-outside="onInteractOutside"
        >
          <!-- Enter presses the submit button, whose handler does the work -->
          <form
            class="flex h-full max-h-[inherit] flex-col"
            @submit.prevent
          >
            <header class="flex items-start gap-3 px-5 pt-4">
              <DialogTitle class="m-0 flex-1 py-0.5 text-base font-semibold">
                {{ title }}
              </DialogTitle>

              <IconButton
                v-if="submit == null"
                icon="mdi-close"
                aria-label="Close"
                class="-mr-2 text-muted-foreground"
                @click="controller.cancel()"
              />
            </header>

            <div
              class="relative min-h-0 flex-1 px-5 pt-3 pb-5"
              :class="
                size === 'lg'
                  ? 'flex flex-col gap-4 md:flex-row md:gap-6'
                  : 'grid content-start gap-4 overflow-y-auto text-sm'
              "
            >
              <slot></slot>

              <LoadingOverlay v-if="loading" />
            </div>

            <footer
              v-if="submit != null"
              class="flex flex-wrap items-center justify-end gap-2 px-5 pb-4"
            >
              <!-- Other things it can do, away from its two answers -->
              <div
                v-if="$slots.actions"
                class="mr-auto flex gap-2"
              >
                <slot name="actions"></slot>
              </div>

              <Button
                variant="outline"
                :autofocus="danger || undefined"
                :disabled="submitting"
                @click="controller.cancel()"
              >
                {{ dismiss }}
              </Button>

              <Button
                type="submit"
                :variant="danger ? 'destructive' : 'default'"
                :disabled="submitDisabled || loading"
                :loading="submitting"
                :delay="delay"
                @click="onSubmit?.()"
              >
                {{ submit }}
              </Button>
            </footer>
          </form>
        </DialogContent>
      </div>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import {
  DialogContent,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui';
import Button from 'src/shared/ui/button/Button.vue';
import IconButton from 'src/shared/ui/button/IconButton.vue';
import LoadingOverlay from 'src/shared/ui/spinner/LoadingOverlay.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { nextTick } from 'vue';

import { DIALOG_KEY } from './controller';

// The frame of every dialog: its title, what it holds and its two answers. One
// that asks nothing leaves `submit` out, and has a button that closes it.
withDefaults(
  defineProps<{
    title: string;
    /** `lg` is for many settings: a phone gives it the whole screen */
    size?: 'sm' | 'md' | 'lg';
    /** What its main button does, in a word or two: "Create page", not "Ok" */
    submit?: string;
    /** What its other button is called, where "Cancel" could be mistaken */
    dismiss?: string;
    submitDisabled?: boolean;
    /** It is being sent by something other than the button's own click */
    submitting?: boolean;
    /** What it does cannot be undone: "Cancel" has the focus */
    danger?: boolean;
    /** See `Button` */
    delay?: boolean;
    /** What it shows is not there yet */
    loading?: boolean;
    /** `@submit`. While a promise it returns is pending, the button waits. */
    onSubmit?: () => unknown;
  }>(),
  { size: 'sm', dismiss: 'Cancel' },
);

const SIZES = {
  sm: 'w-100 max-w-full',
  md: 'w-130 max-w-full',
  lg: 'h-150 w-200 max-w-full max-md:h-full max-md:rounded-none max-md:border-0',
};

const controller = injectStrict(DIALOG_KEY);

defineExpose({
  /** Answers, and closes */
  ok: (value?: unknown) => controller.ok(value),
  cancel: () => controller.cancel(),
});

// The field or button that asks for the focus gets it; otherwise the dialog
// itself, not its first field: that would open a phone's keyboard
function onOpenAutoFocus(event: Event) {
  event.preventDefault();

  const card = event.target as HTMLElement;

  (card.querySelector<HTMLElement>('[autofocus]') ?? card).focus();
}

async function onCloseAutoFocus(event: Event) {
  event.preventDefault();

  // It is still on the page now, with the focus in it
  await nextTick();

  if (
    document.activeElement == null ||
    document.activeElement === document.body
  ) {
    controller.restoreFocus();
  }

  controller.closed();
}

// Answering a message is not leaving the dialog
function onInteractOutside(event: Event) {
  if ((event.target as Element | null)?.closest?.('.toast-host')) {
    event.preventDefault();
  }
}
</script>
