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
        class="pointer-events-none fixed inset-0 z-(--z-overlay) flex items-center justify-center"
        :class="maximized ? 'p-0' : 'p-6'"
      >
        <DialogContent
          data-slot="dialog"
          :aria-describedby="undefined"
          class="floating-surface pointer-events-auto max-h-full overflow-auto border border-border bg-popover text-popover-foreground outline-none"
          :class="
            maximized
              ? 'h-full w-full rounded-none'
              : 'max-w-140 min-w-0 rounded-lg'
          "
          :style="cardStyle"
          @open-auto-focus="onOpenAutoFocus"
          @close-auto-focus="onCloseAutoFocus"
          @interact-outside="onInteractOutside"
        >
          <!-- Enter presses the submit button, whose handler does the work -->
          <form
            class="flex h-full flex-col"
            @submit.prevent
          >
            <template v-if="$slots.header">
              <slot name="header"></slot>

              <Separator />
            </template>

            <slot name="body"></slot>

            <Separator v-if="$slots.header" />

            <slot name="footer"></slot>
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
} from 'reka-ui';
import { DIALOG_KEY } from 'src/shared/ui/dialog/controller';
import { Separator } from 'src/shared/ui/separator';
import { injectStrict } from 'src/shared/utils/inject-strict';
import type { StyleValue } from 'vue';
import { nextTick } from 'vue';

// The frame of every dialog: a header, a body and a footer in a card. Give the
// title in the header as a `DialogTitle` (reka-ui), which names the dialog for
// screen readers.
defineProps<{
  cardStyle?: StyleValue;
  /** It takes the whole screen */
  maximized?: boolean;
}>();

const controller = injectStrict(DIALOG_KEY);

defineExpose({
  onDialogOK: (value?: unknown) => controller.ok(value),
  onDialogCancel: () => controller.cancel(),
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
