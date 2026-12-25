<template>
  <component
    :is="to != null ? RouterLink : href != null ? 'a' : 'button'"
    v-bind="elementProps"
    data-slot="button"
    :class="
      cn(
        buttonVariants({ variant, size }),
        busy && 'pointer-events-none',
        $attrs.class as string,
      )
    "
    :aria-busy="busy ? 'true' : undefined"
    @click="onClick"
  >
    <!-- Kept in place while busy, so that the button neither changes width nor
         loses its name -->
    <span
      class="justify-[inherit] inline-flex min-w-0 items-center gap-2"
      :class="{ 'opacity-0': busy }"
    >
      <AppIcon
        v-if="icon"
        :name="icon"
        size="16px"
      />

      <slot></slot>
    </span>

    <Spinner
      v-if="busy"
      :size="16"
      class="absolute"
    />
  </component>
</template>

<script setup lang="ts">
import { sleep } from '@stdlib/misc';
import AppIcon from 'src/shared/components/AppIcon.vue';
import { Spinner } from 'src/shared/ui/spinner';
import { cn } from 'src/shared/ui/utils';
import { mainLogger } from 'src/shared/utils/logger';
import { computed, ref, useAttrs } from 'vue';
import { type RouteLocationRaw, RouterLink } from 'vue-router';

import { type ButtonVariants, buttonVariants } from './variants';

// The button of the whole app, and a link that looks like one (`to`, `href`).
// While what its click does is pending it shows so and takes no more clicks.
defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariants['variant'];
    size?: ButtonVariants['size'];
    icon?: string;
    disabled?: boolean;
    loading?: boolean;
    /** Waits half a second first, so that it is seen to do something */
    delay?: boolean;
    type?: 'button' | 'submit';
    to?: RouteLocationRaw;
    href?: string;
  }>(),
  { type: 'button' },
);

const attrs = useAttrs();

const running = ref(false);

const busy = computed(() => props.loading || running.value);

const elementProps = computed(() => {
  const { class: _class, onClick: _onClick, ...rest } = attrs;

  if (props.to != null) {
    return { ...rest, to: props.to };
  }

  return props.href != null
    ? { ...rest, href: props.href }
    : { ...rest, type: props.type, disabled: props.disabled };
});

// While busy it is not `disabled`, which would take the focus away from it
async function onClick(event: Event) {
  if (props.disabled || busy.value) {
    event.preventDefault();

    return;
  }

  const handlers = [attrs.onClick ?? []].flat() as ((
    event: Event,
  ) => unknown)[];

  // Without one it does what its element does: follow the link, send the form
  if (handlers.length === 0) {
    return;
  }

  event.preventDefault();

  try {
    if (props.delay) {
      running.value = true;

      await sleep(500);
    }

    const pending = handlers
      .map((handler) => handler(event))
      .filter((result) => result instanceof Promise);

    if (pending.length > 0) {
      running.value = true;

      await Promise.all(pending);
    }
  } catch (error) {
    mainLogger.error(error);
  } finally {
    running.value = false;
  }
}
</script>
