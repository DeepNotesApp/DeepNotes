import type { DeepNotesNotification } from '@deeplib/misc';
import { defineStore } from 'pinia';
import { reactive, toRefs } from 'vue';

export const GROUP_CONTENT_KEYRING = 'group-content-keyring';

export const usePagesStore = defineStore('pages', () => {
  const state = reactive({
    loading: true,

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
    dict: {} as Record<string, any>,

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
