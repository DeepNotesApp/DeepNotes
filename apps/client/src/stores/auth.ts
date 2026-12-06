import { defineStore } from 'pinia';
import { reactive, ref, toRefs } from 'vue';

export const useAuthStore = defineStore('auth', () => {
  const state = reactive({
    loggedIn: false,

    userId: '',
    sessionId: '',

    oldSessionKey: '',
    newSessionKey: '',

    redirect: ref(''),
  });

  return {
    ...toRefs(state),
  };
});

export type AuthStore = ReturnType<typeof useAuthStore>;
