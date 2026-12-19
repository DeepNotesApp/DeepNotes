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
      <div
        style="display: flex"
        class="relative p-4"
      >
        <div class="text-2xl/8">Pages Settings</div>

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

        <q-tabs
          v-model="tab"
          inline-label
          outside-arrows
          mobile-arrows
        >
          <q-tab
            name="General"
            icon="mdi-account"
            label="General"
          />
          <q-tab
            name="Groups"
            icon="mdi-account-group"
            label="Groups"
          />
          <q-tab
            name="Join invitations"
            icon="mdi-calendar"
            label="Join invitations"
          />
          <q-tab
            name="Join requests"
            icon="mdi-account-multiple-plus"
            label="Join requests"
          />
        </q-tabs>
      </template>
    </template>

    <template #body>
      <div
        style="flex: 1; height: 0; display: flex; padding: 0"
        class="relative"
      >
        <template v-if="!maximized">
          <div style="flex: none; width: 200px">
            <TabBtn
              name="General"
              icon="mdi-account"
              :current-tab="tab"
              @set-tab="(targetTab: string) => (tab = targetTab)"
            />
            <TabBtn
              name="Groups"
              icon="mdi-account-group"
              :current-tab="tab"
              @set-tab="(targetTab: string) => (tab = targetTab)"
            />
            <TabBtn
              name="Join invitations"
              icon="mdi-calendar"
              :current-tab="tab"
              @set-tab="(targetTab: string) => (tab = targetTab)"
            />
            <TabBtn
              name="Join requests"
              icon="mdi-account-multiple-plus"
              :current-tab="tab"
              @set-tab="(targetTab: string) => (tab = targetTab)"
            />
          </div>

          <Separator
            orientation="vertical"
            class="self-stretch data-[orientation=vertical]:h-auto"
          />
        </template>

        <div
          style="
            flex: 1;
            padding: 32px;
            display: flex;
            flex-direction: column;
            position: relative;
          "
        >
          <GeneralTab v-if="tab === 'General'" />
          <GroupsTab v-if="tab === 'Groups'" />
          <InvitationsTab v-if="tab === 'Join invitations'" />
          <RequestsTab v-if="tab === 'Join requests'" />

          <LoadingOverlay v-if="!mounted" />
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
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { useRealtimeContext } from 'src/core/realtime/context';
import { uiStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import TabBtn from 'src/shared/components/TabBtn.vue';
import { Separator } from 'src/shared/ui/separator';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, onMounted, provide, ref } from 'vue';

import GeneralTab from './GeneralTab.vue';
import GroupsTab from './GroupsTab.vue';
import InvitationsTab from './InvitationsTab.vue';
import RequestsTab from './RequestsTab.vue';

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;
provide('dialog', dialogRef);

const maximized = computed(
  () => uiStore().width < 800 || uiStore().height < 600,
);

const tab = ref('General');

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
