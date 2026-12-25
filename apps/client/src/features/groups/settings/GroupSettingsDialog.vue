<template>
  <Dialog
    ref="dialogRef"
    title="Group settings"
    size="lg"
    :loading="loading"
  >
    <TabList
      v-model="tab"
      :tabs="tabs"
    />

    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <GeneralTab v-if="tab === 'General'" />
      <PagesTab v-if="tab === 'Pages'" />
      <MembersTab v-if="tab === 'Members'" />
      <InvitationsTab v-if="tab === 'Join invitations'" />
      <RequestsTab v-if="tab === 'Join requests'" />
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { sleep } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore, pagesStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { userSession } from 'src/core/user-session';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import TabList from 'src/shared/ui/list/TabList.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, onMounted, provide, ref } from 'vue';

import GeneralTab from './GeneralTab/GeneralTab.vue';
import InvitationsTab from './InvitationsTab/InvitationsTab.vue';
import MembersTab from './MembersTab/MembersTab.vue';
import PagesTab from './PagesTab/PagesTab.vue';
import RequestsTab from './RequestsTab/RequestsTab.vue';

const props = defineProps<{
  groupId: string;
  initialTab?: string;
}>();

provide('groupId', props.groupId);

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;
provide('dialog', dialogRef);

const pageIds = ref<Set<string>>(new Set());
const hasMorePages = ref(true);
provide('pageIds', pageIds);
provide('hasMorePages', hasMorePages);

const tab = ref(props.initialTab ?? 'General');

const realtimeCtx = useRealtimeContext();
provide('realtimeCtx', realtimeCtx);

const loading = ref(true);

const tabs = computed(() => {
  const result = [{ name: 'General', icon: 'mdi-account-group' }];

  if (loading.value) {
    return result;
  }

  const memberKey = `${props.groupId}:${authStore().userId}`;

  if (
    realtimeCtx.hget('group-member', memberKey, 'exists') ||
    realtimeCtx.hget('group', props.groupId, 'is-public')
  ) {
    result.push({ name: 'Pages', icon: 'mdi-note' });
  }

  const permissions =
    rolesMap()[realtimeCtx.hget('group-member', memberKey, 'role')]
      ?.permissions;

  if (
    props.groupId !== userSession.personalGroupId &&
    permissions?.viewGroupPages
  ) {
    result.push({ name: 'Members', icon: 'mdi-wallet-membership' });

    if (permissions.manageLowerRanks) {
      result.push(
        { name: 'Join invitations', icon: 'mdi-calendar' },
        { name: 'Join requests', icon: 'mdi-account-multiple-plus' },
      );
    }
  }

  return result;
});

onMounted(async () => {
  try {
    if (
      pagesStore().groups[props.groupId] == null &&
      props.groupId !== userSession.personalGroupId &&
      authStore().loggedIn
    ) {
      const groupUserIds = await trpcClient.groups.getUserIds.query({
        groupId: props.groupId,
      });

      pagesStore().groups[props.groupId] = {
        userIds: new Set(groupUserIds),
      };
    }

    await sleep();

    await watchUntilTrue(() => !appRuntime.realtime.loading);

    loading.value = false;
  } catch (error) {
    handleError(error);
  }
});
</script>
