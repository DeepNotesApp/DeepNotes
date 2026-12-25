<template>
  <!-- `aria-live` also keeps it reachable while a dialog hides the rest of the
       page from assistive technology -->
  <div
    aria-live="polite"
    class="toast-host pointer-events-none fixed inset-x-0 bottom-0 flex flex-col flex-nowrap! items-center gap-2 p-3"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-4 opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-for="toast in toasts.items"
        :key="toast.id"
        role="alert"
        class="toast pointer-events-auto relative flex max-w-[min(95vw,36rem)] flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-l-4 border-border bg-popover px-4 py-2.5 text-sm text-popover-foreground"
        :class="toast.type != null && ACCENTS[toast.type]"
        @mouseenter="toasts.hold(toast.id)"
        @mouseleave="toasts.release(toast.id)"
        @focusin="toasts.hold(toast.id)"
        @focusout="toasts.release(toast.id)"
      >
        <div class="min-w-0 flex-1 basis-48">
          <div class="wrap-break-word whitespace-pre-line">
            {{ toast.message }}
          </div>

          <div
            v-if="toast.caption"
            class="text-xs text-muted-foreground"
          >
            {{ toast.caption }}
          </div>
        </div>

        <div
          v-if="toast.actions?.length"
          class="flex flex-wrap gap-1"
        >
          <button
            v-for="action in toast.actions"
            :key="action.label"
            type="button"
            class="cursor-pointer rounded-md border-0 bg-transparent px-2.5 py-1.5 text-sm font-medium hover:bg-hover"
            :class="TONES[action.tone ?? 'default']"
            @click="act(toast.id, action)"
          >
            {{ action.label }}
          </button>
        </div>

        <span
          v-if="toast.count > 1"
          class="absolute -top-2 -right-2 rounded-full border border-border bg-popover px-1.5 text-xs"
        >
          {{ toast.count }}
        </span>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { type ToastAction, toasts, type ToastType } from './toasts';

const ACCENTS: Record<ToastType, string> = {
  positive: 'border-l-success',
  negative: 'border-l-destructive',
  warning: 'border-l-warning',
  info: 'border-l-info',
};

const TONES = {
  default: 'text-link',
  positive: 'text-success',
  negative: 'text-destructive',
};

function act(id: number, action: ToastAction) {
  toasts.dismiss(id);
  void action.handler?.();
}
</script>

<style scoped>
/* Above everything, the loading overlay and the dialogs included */
.toast-host {
  z-index: 2147483647;
}
.toast {
  box-shadow: var(--shadow-popover) !important;
}
</style>
