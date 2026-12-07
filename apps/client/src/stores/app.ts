import { defineStore } from 'pinia';
import { reactive, toRefs } from 'vue';

export const useAppStore = defineStore('app', () => {
  const state = reactive({
    loading: true,

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
    dict: {} as Record<string, any>,
  });

  return {
    ...toRefs(state),
  };
});
