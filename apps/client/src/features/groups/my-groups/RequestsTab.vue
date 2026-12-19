<template>
  <div v-if="requestGroupsIds.length === 0">
    You have no pending group join requests.
  </div>

  <template v-else>
    <div style="display: flex">
      <DeepBtn
        label="Select all"
        color="primary"
        :disable="finalSelectedGroupIds.length === requestGroupsIds.length"
        @click="selectAll()"
      />

      <Gap style="width: 16px" />

      <DeepBtn
        label="Clear selection"
        color="primary"
        :disable="finalSelectedGroupIds.length === 0"
        @click="deselectAll()"
      />
    </div>

    <Gap style="height: 16px" />

    <div style="flex: 1; height: 0; display: flex">
      <div style="flex: 1">
        <Checklist
          :item-ids="groupIds"
          :selected-item-ids="baseSelectedGroupIds"
          @select="(pageId) => baseSelectedGroupIds.add(pageId)"
          @unselect="(pageId) => baseSelectedGroupIds.delete(pageId)"
          style="
            border-radius: 10px;
            padding: 0;
            overflow-y: auto;
            max-height: 100%;
            background-color: var(--secondary);
          "
        >
          <template #item="{ itemId: groupId }">
            <ListItemSection>
              <ListItemLabel>
                {{ groupNames()(groupId).get().text }}
              </ListItemLabel>
            </ListItemSection>
          </template>
        </Checklist>
      </div>

      <Gap style="width: 16px" />

      <div
        style="flex: none; width: 200px; display: flex; flex-direction: column"
      >
        <DeepBtn
          label="Go to main page"
          color="primary"
          :disable="activeGroupId == null"
          @click="goToMainPage($event as MouseEvent)"
        />

        <DeepBtn
          label="Cancel"
          color="negative"
          :disable="finalSelectedGroupIds.length === 0"
          @click="cancelSelectedRequests()"
        />
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import { groupNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { cancelJoinRequest } from 'src/features/groups/api/join-requests/cancel';
import { usePages } from 'src/features/pages/use-pages';
import Checklist from 'src/shared/components/Checklist.vue';
import type CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { runBulkAction } from 'src/shared/utils/bulk-action';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError, isCtrlDown } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const pages = usePages();

const dialog = injectStrict<Ref<InstanceType<typeof CustomDialog>>>('dialog');

const groupIds = injectStrict<Ref<string[]>>('groupIds');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const requestGroupsIds = computed(() =>
  groupIds.value.filter(
    (groupId) =>
      realtimeCtx.hget('group', groupId, 'permanent-deletion-date') == null &&
      realtimeCtx.hget(
        'group-join-request',
        `${groupId}:${authStore().userId}`,
        'rejected',
      ) === false,
  ),
);

const baseSelectedGroupIds = ref(new Set<string>());

const finalSelectedGroupIds = computed(() =>
  requestGroupsIds.value.filter((groupId) =>
    baseSelectedGroupIds.value.has(groupId),
  ),
);

const activeGroupId = computed(() => {
  if (finalSelectedGroupIds.value.length !== 1) {
    return null;
  }

  return finalSelectedGroupIds.value[0];
});

function selectAll() {
  for (const groupId of requestGroupsIds.value) {
    baseSelectedGroupIds.value.add(groupId);
  }
}
function deselectAll() {
  for (const groupId of requestGroupsIds.value) {
    baseSelectedGroupIds.value.delete(groupId);
  }
}

async function cancelSelectedRequests() {
  try {
    await asyncDialog({
      title: 'Cancel request(s)',
      message: 'Are you sure you want to cancel the selected join requests?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await runBulkAction(
      finalSelectedGroupIds.value.slice(),
      async (groupId) => {
        await cancelJoinRequest({
          groupId,
        });
      },
      {
        noun: 'join request',
        verb: 'cancel',
        past: 'canceled',
        progress: 'Canceling join requests...',
      },
      $quasar().notify,
    );

    baseSelectedGroupIds.value.clear();
  } catch (error) {
    handleError(error);
  }
}

async function goToMainPage(event: MouseEvent) {
  const groupId = activeGroupId.value;

  if (groupId == null) {
    return;
  }

  await pages.goToGroup(groupId, {
    openInNewTab: isCtrlDown(event),
  });

  dialog.value.onDialogOK();
}
</script>
