import { defineStore } from 'pinia';
import { reactive, toRefs } from 'vue';

/** The first-run tutorial: whether it is on, and the step the user is at. */
export const useTutorialStore = defineStore('tutorial', () => {
  const state = reactive({
    isNewUser: false,
    step: 1,
  });

  /** Starts over: a signed-in user's data was just loaded. */
  function restart(isNewUser: boolean) {
    state.isNewUser = isNewUser;
    state.step = 1;
  }

  return {
    ...toRefs(state),
    restart,
  };
});

export type TutorialStore = ReturnType<typeof useTutorialStore>;
