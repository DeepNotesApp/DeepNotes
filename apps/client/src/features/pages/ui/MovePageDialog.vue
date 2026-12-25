<template>
  <Dialog
    ref="dialogRef"
    title="Move page"
    submit="Move page"
    @submit="_movePage()"
  >
    <SelectField
      v-model="destGroupId"
      label="Destination group"
      :options="groupOptions"
    />

    <Checkbox
      label="Set as group's main page"
      :disabled="destGroupId === 'new'"
      :model-value="setAsMainPage || destGroupId === 'new'"
      @update:model-value="(value) => (setAsMainPage = value)"
    />

    <NewGroupFields
      v-if="destGroupId === 'new'"
      v-model="group"
    />
  </Dialog>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { appRuntime } from 'src/core/app-runtime-state';
import { groupNames } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { prefillUserName } from 'src/core/self-user-name';
import { authStore } from 'src/core/stores';
import type { movePage } from 'src/features/pages/api/move';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import SelectField from 'src/shared/ui/form/SelectField.vue';
import type { Ref } from 'vue';
import { computed, onMounted, ref, toRef } from 'vue';

import { groupCreation, newGroup } from './new-group';
import NewGroupFields from './NewGroupFields.vue';

const props = defineProps<{
  groupId: string;
}>();

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const groupIds = ref<string[]>([]);
const groupMemberRoles = ref<string[]>([]);
const destGroupId = ref<string>();

const setAsMainPage = ref(false);

// Group creation

const group = ref(newGroup());

const realtimeCtx = useRealtimeContext();

const groupOptions = computed(() => [
  { value: 'new', label: '(New group)' },
  ...groupIds.value
    .map((groupId, groupIndex) => {
      if (
        realtimeCtx.hget('group', groupId, 'permanent-deletion-date') != null
      ) {
        return;
      }

      if (
        groupId !== props.groupId &&
        !rolesMap()[groupMemberRoles.value[groupIndex]]?.permissions
          .editGroupPages
      ) {
        return;
      }

      const groupName = groupNames()(groupId).get();

      if (groupName.status === 'success') {
        return { value: groupId, label: groupName.text };
      }
    })
    .filter((item) => item != null),
]);

onMounted(async () => {
  destGroupId.value = props.groupId;
  groupIds.value = [props.groupId];

  await Promise.all([
    (async () => {
      groupIds.value = (await appRuntime.realtime.hget(
        'user',
        authStore().userId,
        'recent-group-ids',
      )) ?? [props.groupId];

      groupMemberRoles.value = await Promise.all(
        groupIds.value.map((groupId) =>
          appRuntime.realtime.hget(
            'group-member',
            `${groupId}:${authStore().userId}`,
            'role',
          ),
        ),
      );
    })(),

    (async () => {
      await prefillUserName(toRef(group.value, 'memberName'));
    })(),
  ]);
});

async function _movePage() {
  if (destGroupId.value == null) {
    return;
  }

  dialogRef.value.ok({
    destGroupId: destGroupId.value,
    setAsMainPage: setAsMainPage.value,

    ...(destGroupId.value === 'new'
      ? {
          groupCreation: groupCreation(group.value),
        }
      : {}),
  } as Parameters<typeof movePage>[0]);
}
</script>
