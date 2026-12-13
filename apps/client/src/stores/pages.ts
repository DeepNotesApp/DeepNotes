import type { DeepNotesNotification } from '@deeplib/misc';
import type { SymmetricKey } from '@stdlib/crypto';
import { defineStore } from 'pinia';
import { reactive, toRefs } from 'vue';

export const usePagesStore = defineStore('pages', () => {
  const state = reactive({
    loading: true,

    /**
     * The key of each group password entered, for as long as the app is open:
     * the group's keys are read again whenever they change.
     */
    groupPasswordKeys: {} as Record<string, SymmetricKey>,

    notifications: {
      items: [] as DeepNotesNotification[],
      hasMore: true,
      lastNotificationRead: -1 as number | undefined,
    },

    groups: {} as Record<string, { userIds: Set<string> }>,
  });

  return {
    ...toRefs(state),
  };
});
