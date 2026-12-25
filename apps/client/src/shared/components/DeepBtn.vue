<template>
  <component
    :is="to != null ? RouterLink : href != null ? 'a' : 'button'"
    v-bind="linkProps"
    data-slot="button"
    :data-color="color"
    :data-flat="flat ? '' : undefined"
    :class="
      cn(
        'relative inline-flex cursor-pointer items-center justify-center border border-transparent text-sm/normal font-medium no-underline outline-offset-2 select-none',
        round
          ? 'size-10.5 shrink-0 rounded-full p-0'
          : dense
          ? 'min-h-8 rounded-md px-1.5 py-0.5'
          : 'min-h-9 rounded-md px-4 py-1',
        lookOf(color, flat),
        disable && 'cursor-default opacity-60',
        busy && 'pointer-events-none',
        $attrs.class as string,
      )
    "
    :aria-busy="busy ? 'true' : undefined"
    @click="onClick"
  >
    <span
      class="flex items-center justify-center gap-2 text-center"
      :class="{ invisible: busy }"
    >
      <AppIcon
        v-if="icon"
        :name="icon"
      />

      <template v-if="label">{{ label }}</template>

      <slot></slot>
    </span>

    <Spinner
      v-if="busy"
      :size="18"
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

// The button of the app's own screens. While what it does is pending it shows
// so and takes no more clicks.
defineOptions({ inheritAttrs: false });

type Color = 'primary' | 'secondary' | 'negative' | 'positive';

const props = withDefaults(
  defineProps<{
    label?: string;
    icon?: string;
    color?: Color;
    /** Without a box: only the text has the color */
    flat?: boolean;
    round?: boolean;
    /** Lower, with less room at the sides */
    dense?: boolean;
    disable?: boolean;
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
const inactive = computed(() => props.disable || busy.value);

const linkProps = computed(() => {
  const { class: _class, onClick: _onClick, ...rest } = attrs;

  if (props.to != null) {
    return { ...rest, to: props.to };
  }

  return props.href != null
    ? { ...rest, href: props.href }
    : { ...rest, type: props.type, disabled: props.disable };
});

function lookOf(color: Color | undefined, flat: boolean) {
  if (flat) {
    return cn(
      'bg-transparent hover:bg-hover',
      {
        primary: 'text-link',
        secondary: 'text-muted-foreground',
        negative: 'text-destructive',
        positive: 'text-success',
        none: 'text-inherit',
      }[color ?? 'none'],
    );
  }

  return {
    primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
    positive: 'bg-success text-background hover:bg-success/90',
    secondary: 'border-input bg-transparent text-foreground hover:bg-hover',
    negative:
      'border-destructive/45 bg-transparent text-destructive hover:bg-hover',
    none: 'bg-transparent text-inherit hover:bg-hover',
  }[color ?? 'none'];
}

// While busy it is not `disabled`, which would take the focus away from it
async function onClick(event: Event) {
  if (inactive.value) {
    event.preventDefault();

    return;
  }

  const handlers = [attrs.onClick ?? []].flat() as ((
    event: Event,
  ) => unknown)[];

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
