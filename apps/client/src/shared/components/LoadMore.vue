<template>
  <div
    v-if="!disable"
    ref="sentinel"
    class="my-4 flex justify-center"
  >
    <Spinner v-if="loading" />
  </div>
</template>

<script setup lang="ts">
import { Spinner } from 'src/shared/ui/spinner';
import { onBeforeUnmount, ref, watch } from 'vue';

// The end of a list that is loaded in parts: put it after the items. While it
// is in sight (or about to be) it asks for the next part, until `disable`.
const props = defineProps<{
  /** Loads the next part; handles its own errors */
  load: () => Promise<unknown>;
  /** There is no more */
  disable?: boolean;
}>();

const AHEAD_PX = 250;

const sentinel = ref<HTMLElement>();
const loading = ref(false);

let observer: IntersectionObserver | undefined;

// The margin only counts from the element that scrolls
function scrollParent(elem: HTMLElement | null): HTMLElement | null {
  for (; elem != null; elem = elem.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(elem).overflowY)) {
      return elem;
    }
  }

  return null;
}

async function loadNext(elem: HTMLElement) {
  if (loading.value) {
    return;
  }

  loading.value = true;

  try {
    await props.load();
  } finally {
    loading.value = false;
  }

  // Observing it again reports where it is now: a short part may have left it
  // in sight, and then nothing would change to be told about
  if (sentinel.value === elem) {
    observer?.unobserve(elem);
    observer?.observe(elem);
  }
}

watch(
  sentinel,
  (elem) => {
    observer?.disconnect();

    if (elem == null) {
      return;
    }

    observer = new IntersectionObserver(
      (entries) => {
        if (entries.at(-1)?.isIntersecting) {
          void loadNext(elem);
        }
      },
      {
        root: scrollParent(elem.parentElement),
        rootMargin: `${AHEAD_PX}px`,
      },
    );

    observer.observe(elem);
  },
  { flush: 'post' },
);

onBeforeUnmount(() => observer?.disconnect());
</script>
