<template>
  <div
    v-if="narrow && open"
    class="absolute inset-0 z-(--z-sidebar) bg-[rgb(15_15_15/0.4)]"
    @click="open = false"
  ></div>

  <!-- Closed, it stays out of sight and out of reach of the keyboard. Beside
       the page it makes room for itself; on a phone it covers the page. -->
  <aside
    class="relative z-(--z-sidebar) flex-none transition-[margin,transform,visibility] duration-200"
    :class="[
      side === 'left' ? 'left-0' : 'right-0',
      narrow && 'absolute! inset-y-0 max-w-[85vw]',
      !open && 'invisible',
    ]"
    :style="{ width: `${width}px`, ...away }"
    :inert="!open"
  >
    <slot></slot>
  </aside>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';

const open = defineModel<boolean>('open', { required: true });

const props = defineProps<{
  side: 'left' | 'right';
  width: number;
  /** On a phone: over the page, instead of beside it */
  narrow: boolean;
}>();

const away = computed(() => {
  if (open.value) {
    return {};
  }

  if (props.narrow) {
    return {
      transform: `translateX(${props.side === 'left' ? '-100%' : '100%'})`,
    };
  }

  return props.side === 'left'
    ? { marginLeft: `-${props.width}px` }
    : { marginRight: `-${props.width}px` };
});

const route = useRoute();

// Covering the page, it goes away once another page is chosen, or when the
// window becomes that narrow
watch([() => route.path, () => props.narrow], () => {
  if (props.narrow) {
    open.value = false;
  }
});
</script>
