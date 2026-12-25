<template>
  <SelectionList
    :item-ids="memberGroupsIds"
    :selected="baseSelectedGroupIds"
    empty="You are in no group yet."
  >
    <template #item="{ itemId }">
      <ListItemSection>
        <ListItemLabel>{{ groupNames()(itemId).get().text }}</ListItemLabel>
        <ListItemLabel caption>
          {{
            rolesMap()[
              realtimeCtx.hget(
                'group-member',
                `${itemId}:${authStore().userId}`,
                'role',
              )
            ]?.name
          }}
        </ListItemLabel>
      </ListItemSection>
    </template>

    <template #actions>
      <Button
        variant="outline"
        :disabled="activeGroupId == null"
        @click="goToMainPage"
      >
        Go to main page
      </Button>
      <Button
        variant="destructive-outline"
        :disabled="finalSelectedGroupIds.length === 0"
        @click="leaveSelectedGroups()"
      >
        Leave
      </Button>
    </template>
  </SelectionList>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { groupNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { removeGroupUser } from 'src/features/groups/api/remove-user';
import { usePages } from 'src/features/pages/use-pages';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import type Dialog from 'src/shared/ui/dialog/Dialog.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import SelectionList from 'src/shared/ui/list/SelectionList.vue';
import { showToast } from 'src/shared/ui/toast';
import { runBulkAction } from 'src/shared/utils/bulk-action';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError, isCtrlDown } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const pages = usePages();

const dialog = injectStrict<Ref<InstanceType<typeof Dialog>>>('dialog');

const groupIds = injectStrict<Ref<string[]>>('groupIds');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const memberGroupsIds = computed(() =>
  groupIds.value.filter(
    (groupId) =>
      realtimeCtx.hget('group', groupId, 'permanent-deletion-date') == null &&
      realtimeCtx.hget(
        'group-member',
        `${groupId}:${authStore().userId}`,
        'exists',
      ),
  ),
);

const baseSelectedGroupIds = ref(new Set<string>());

const finalSelectedGroupIds = computed(() =>
  memberGroupsIds.value.filter((groupId) =>
    baseSelectedGroupIds.value.has(groupId),
  ),
);

const activeGroupId = computed(() => {
  if (finalSelectedGroupIds.value.length !== 1) {
    return null;
  }

  return finalSelectedGroupIds.value[0];
});

async function leaveSelectedGroups() {
  try {
    await confirmDialog({
      title: 'Leave groups',
      message: 'Are you sure you want to leave the selected groups?',
      confirm: 'Leave',
      danger: true,
    });

    await runBulkAction(
      finalSelectedGroupIds.value.slice(),
      async (groupId) => {
        await removeGroupUser({
          groupId,
          patientId: authStore().userId,
        });
      },
      {
        noun: 'group',
        verb: 'leave',
        past: 'left',
        progress: 'Leaving groups...',
      },
      showToast,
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

  dialog.value.ok();
}
</script>
