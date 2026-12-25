<template>
  <Dialog
    ref="dialogRef"
    title="Groups and invitations"
    size="lg"
    :loading="!mounted"
  >
    <TabList
      v-model="tab"
      :tabs="tabs"
    />

    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <GeneralTab v-if="tab === 'General'" />
      <GroupsTab v-if="tab === 'Groups'" />
      <InvitationsTab v-if="tab === 'Join invitations'" />
      <RequestsTab v-if="tab === 'Join requests'" />
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { useRealtimeContext } from 'src/core/realtime/context';
import { trpcClient } from 'src/core/trpc';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import TabList from 'src/shared/ui/list/TabList.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { onMounted, provide, ref } from 'vue';

import GeneralTab from './GeneralTab.vue';
import GroupsTab from './GroupsTab.vue';
import InvitationsTab from './InvitationsTab.vue';
import RequestsTab from './RequestsTab.vue';

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;
provide('dialog', dialogRef);

const tab = ref('General');
const tabs = [
  { name: 'General', icon: 'mdi-account' },
  { name: 'Groups', icon: 'mdi-account-group' },
  { name: 'Join invitations', icon: 'mdi-calendar' },
  { name: 'Join requests', icon: 'mdi-account-multiple-plus' },
];

const groupIds = ref<string[]>([]);
provide('groupIds', groupIds);

const realtimeCtx = useRealtimeContext();
provide('realtimeCtx', realtimeCtx);

const mounted = ref(false);

onMounted(async () => {
  try {
    groupIds.value = await trpcClient.users.pages.getGroupIds.query();

    await watchUntilTrue(() => !appRuntime.realtime.loading);

    mounted.value = true;
  } catch (error) {
    handleError(error);
  }
});
</script>
