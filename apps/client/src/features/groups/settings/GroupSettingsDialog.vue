<template>
  <CustomDialog
    ref="dialogRef"
    :maximized="maximized"
    :card-style="{
      'max-width': 'unset',
      width: maximized ? undefined : '800px',
      height: maximized ? undefined : '600px',
    }"
  >
    <template #header>
      <div class="relative flex p-4">
        <DialogTitle
          as="div"
          class="text-2xl/8"
          >Group Settings</DialogTitle
        >

        <div class="grow!" />

        <DeepBtn
          icon="mdi-close"
          color="primary"
          flat
          round
          style="margin: -5px; height: 42px"
          @click="dialogRef.onDialogCancel()"
        />
      </div>

      <template v-if="maximized">
        <Separator />

        <TabList
          v-model="tab"
          :tabs="tabs"
          horizontal
        />
      </template>
    </template>

    <template #body>
      <div class="relative flex h-0 flex-1 p-0">
        <template v-if="!maximized">
          <TabList
            v-model="tab"
            :tabs="tabs"
          />

          <Separator
            orientation="vertical"
            class="self-stretch data-[orientation=vertical]:h-auto"
          />
        </template>

        <div class="relative flex flex-1 flex-col overflow-auto p-8">
          <GeneralTab v-if="tab === 'General'" />
          <PagesTab v-if="tab === 'Pages'" />
          <MembersTab v-if="tab === 'Members'" />
          <InvitationsTab v-if="tab === 'Join invitations'" />
          <RequestsTab v-if="tab === 'Join requests'" />

          <LoadingOverlay v-if="loading" />
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Close"
          color="primary"
          @click="dialogRef.onDialogOK()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { sleep } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { DialogTitle } from 'reka-ui';
import { appRuntime } from 'src/core/app-runtime-state';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore, pagesStore, uiStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { userSession } from 'src/core/user-session';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import TabList from 'src/shared/components/TabList.vue';
import { Separator } from 'src/shared/ui/separator';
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

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;
provide('dialog', dialogRef);

const pageIds = ref<Set<string>>(new Set());
const hasMorePages = ref(true);
provide('pageIds', pageIds);
provide('hasMorePages', hasMorePages);

const maximized = computed(
  () => uiStore().width < 800 || uiStore().height < 600,
);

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
