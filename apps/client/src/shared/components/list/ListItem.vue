<template>
  <component
    :is="to != null ? RouterLink : href != null ? 'a' : 'div'"
    v-bind="linkProps"
    data-slot="list-item"
    :class="
      cn(
        'relative flex min-h-8 flex-nowrap items-center rounded-md px-2 py-1 text-sm/normal text-foreground no-underline outline-none select-none',
        clickable && !disable && 'cursor-pointer hover:bg-hover',
        isActive && cn('bg-hover-strong hover:bg-hover-strong', activeClass),
        disable && 'cursor-not-allowed opacity-60',
        attrs.class as string,
      )
    "
    :role="clickable && to == null && href == null ? 'button' : undefined"
    :tabindex="clickable && !disable ? 0 : undefined"
    :aria-disabled="disable ? 'true' : undefined"
    @click="onClick"
    @keydown.enter="onEnter"
  >
    <slot></slot>
  </component>
</template>

<script setup lang="ts">
import { cn } from 'src/shared/ui/utils';
import { computed, useAttrs } from 'vue';
import { type RouteLocationRaw, RouterLink } from 'vue-router';

// What Quasar's q-item does: a row with sections; `clickable` makes it a
// button, `to` a router link and `href` a link; `disable` keeps it from
// reacting. The look is the one src/css/ui.css gave q-item.
defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    clickable?: boolean;
    disable?: boolean;
    /** Shown as the current one; a router link left undefined is blue while its route is current */
    active?: boolean;
    to?: RouteLocationRaw;
    href?: string;
    /** More classes for it while `active` */
    activeClass?: string;
  }>(),
  { active: undefined },
);

const attrs = useAttrs();

const isActive = computed(() => props.active === true);

const linkProps = computed(() => {
  const { class: _class, onClick: _onClick, ...rest } = attrs;

  return {
    ...rest,
    ...(props.to == null
      ? {}
      : {
          to: props.to,
          activeClass: props.active === undefined ? 'text-primary' : '',
        }),
    ...(props.href == null ? {} : { href: props.href }),
  };
});

function handlers() {
  const onClick = attrs.onClick as
    | ((event: Event) => void)
    | ((event: Event) => void)[]
    | undefined;

  return onClick == null ? [] : Array.isArray(onClick) ? onClick : [onClick];
}

function onClick(event: Event) {
  if (props.disable) {
    event.preventDefault();

    return;
  }

  for (const handler of handlers()) {
    handler(event);
  }
}

function onEnter(event: KeyboardEvent) {
  // Like q-item: Enter acts as a click on what is not a link already
  if (props.clickable && props.to == null && props.href == null) {
    onClick(event);
  }
}
</script>
