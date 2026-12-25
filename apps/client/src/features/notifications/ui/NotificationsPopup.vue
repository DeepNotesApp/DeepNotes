<template>
  <Menu
    v-model:open="open"
    align="center"
    style="width: 250px"
    @update:open="(open) => open && onBeforeShow()"
  >
    <template #trigger>
      <slot name="trigger"></slot>
    </template>

    <template v-if="pagesStore().notifications.items.length === 0">
      <div class="m-3 flex flex-col text-center">
        You have no notifications.
      </div>
    </template>

    <template v-else>
      <template
        v-for="notification in pagesStore().notifications.items"
        :key="notification.id"
      >
        <GroupRequestSent
          v-if="notification.type === 'group-request-sent'"
          :notification="notification"
        />
        <GroupRequestCanceled
          v-else-if="notification.type === 'group-request-canceled'"
          :notification="notification"
        />
        <GroupRequestAccepted
          v-else-if="notification.type === 'group-request-accepted'"
          :notification="notification"
        />
        <GroupRequestRejected
          v-else-if="notification.type === 'group-request-rejected'"
          :notification="notification"
        />

        <GroupInvitationSent
          v-else-if="notification.type === 'group-invitation-sent'"
          :notification="notification"
        />
        <GroupInvitationCanceled
          v-else-if="notification.type === 'group-invitation-canceled'"
          :notification="notification"
        />
        <GroupInvitationAccepted
          v-else-if="notification.type === 'group-invitation-accepted'"
          :notification="notification"
        />
        <GroupInvitationRejected
          v-else-if="notification.type === 'group-invitation-rejected'"
          :notification="notification"
        />

        <GroupMemberRoleChanged
          v-else-if="notification.type === 'group-member-role-changed'"
          :notification="notification"
        />
        <GroupMemberRemoved
          v-else-if="notification.type === 'group-member-removed'"
          :notification="notification"
        />
      </template>

      <LoadMore
        :load="loadMore"
        :disable="!pagesStore().notifications.hasMore"
      />
    </template>
  </Menu>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/core/realtime/context';
import { pagesStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import LoadMore from 'src/shared/components/LoadMore.vue';
import { Menu } from 'src/shared/ui/menu';
import { handleError } from 'src/shared/utils/misc';
import { provide, ref } from 'vue';

import GroupInvitationAccepted from './Items/GroupInvitationAccepted.vue';
import GroupInvitationCanceled from './Items/GroupInvitationCanceled.vue';
import GroupInvitationRejected from './Items/GroupInvitationRejected.vue';
import GroupInvitationSent from './Items/GroupInvitationSent.vue';
import GroupMemberRemoved from './Items/GroupMemberRemoved.vue';
import GroupMemberRoleChanged from './Items/GroupMemberRoleChanged.vue';
import GroupRequestAccepted from './Items/GroupRequestAccepted.vue';
import GroupRequestCanceled from './Items/GroupRequestCanceled.vue';
import GroupRequestRejected from './Items/GroupRequestRejected.vue';
import GroupRequestSent from './Items/GroupRequestSent.vue';

const open = ref(false);
provide('closeNotifications', () => (open.value = false));

const realtimeCtx = useRealtimeContext();
provide('realtimeCtx', realtimeCtx);

async function onBeforeShow() {
  try {
    if (pagesStore().notifications.items[0]?.id == null) {
      return;
    }

    if (
      pagesStore().notifications.items[0].id ===
      pagesStore().notifications.lastNotificationRead
    ) {
      return;
    }

    pagesStore().notifications.lastNotificationRead =
      pagesStore().notifications.items[0].id;

    await trpcClient.users.pages.notifications.markAsRead.mutate();
  } catch (error) {
    handleError(error);
  }
}

async function loadMore() {
  try {
    const notifications = await trpcClient.users.pages.notifications.load.query(
      { lastNotificationId: pagesStore().notifications.items.at(-1)?.id },
    );

    pagesStore().notifications.items.push(...notifications.items);
    pagesStore().notifications.hasMore = notifications.hasMore;
  } catch (error) {
    handleError(error);

    pagesStore().notifications.hasMore = false;
  }
}
</script>
