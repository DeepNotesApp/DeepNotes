import { useMediaQuery } from '@vueuse/core';
import { computed } from 'vue';

/** What to call a double click: by the main pointer, as laptops may have both */
export function useDoubleClickName() {
  const touch = useMediaQuery('(pointer: coarse)');

  return computed(() => (touch.value ? 'double-tap' : 'double-click'));
}
