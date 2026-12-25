import { defineStore } from 'pinia';
import { reactive, toRefs } from 'vue';

export const useAuthStore = defineStore('auth', () => {
  const state = reactive({
    loggedIn: false,

    userId: '',
    sessionId: '',

    oldSessionKey: '',
    newSessionKey: '',
  });

  return {
    ...toRefs(state),
  };
});

export type AuthStore = ReturnType<typeof useAuthStore>;
