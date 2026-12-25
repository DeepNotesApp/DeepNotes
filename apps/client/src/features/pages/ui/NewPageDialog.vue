<template>
  <Dialog
    ref="dialogRef"
    title="Create page"
    submit="Create page"
    @submit="_createPage()"
  >
    <TextField
      ref="pageRelativeTitleElem"
      v-model="pageRelativeTitle"
      label="Page title"
      :maxlength="maxPageTitleLength"
    />

    <SelectField
      label="Destination group"
      :options="groupOptions"
      :model-value="destGroupId"
      @update:model-value="onGroupChange"
      @close-auto-focus="onGroupChosen"
    />

    <NewGroupFields
      v-if="destGroupId === 'new'"
      ref="newGroupElem"
      v-model="group"
    />
  </Dialog>
</template>

<script setup lang="ts">
import { maxPageTitleLength, rolesMap } from '@deeplib/misc';
import { sleep } from '@stdlib/misc';
import { appRuntime } from 'src/core/app-runtime-state';
import { groupNames } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { prefillUserName } from 'src/core/self-user-name';
import { authStore } from 'src/core/stores';
import { createPage } from 'src/features/pages/api/create';
import { pageCreatedMessage } from 'src/features/pages/created-message';
import { usePages } from 'src/features/pages/use-pages';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import SelectField from 'src/shared/ui/form/SelectField.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, onMounted, ref, toRef } from 'vue';

import { groupCreation, newGroup } from './new-group';
import NewGroupFields from './NewGroupFields.vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const props = defineProps<{
  initialPageTitle: string;
  /** The group of the page the new one is made from. */
  groupId: string;
}>();

const pageRelativeTitle = ref(props.initialPageTitle);
const pageRelativeTitleElem = ref<InstanceType<typeof TextField>>();

const realtimeCtx = useRealtimeContext();

const groupIds = ref<string[]>([]);
const groupMemberRoles = ref<string[]>([]);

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

const destGroupId = ref('');

// Choosing a new group moves the title typed so far to the group's name, which
// is then what is left to write
let fieldToFocus: Ref<{ focus: () => void } | undefined> | undefined;

function onGroupChange(value: string) {
  if (value === 'new') {
    group.value.name = pageRelativeTitle.value;
    pageRelativeTitle.value = 'Main page';
    fieldToFocus = newGroupElem;
  } else if (destGroupId.value === 'new') {
    pageRelativeTitle.value = group.value.name;
    fieldToFocus = pageRelativeTitleElem;
  }

  destGroupId.value = value;
}

function onGroupChosen(event: Event) {
  if (fieldToFocus != null) {
    event.preventDefault();

    fieldToFocus.value?.focus();
    fieldToFocus = undefined;
  }
}

// Group creation

const group = ref(newGroup());
const newGroupElem = ref<InstanceType<typeof NewGroupFields>>();

onMounted(async () => {
  // Initialize group IDs

  destGroupId.value = props.groupId;
  groupIds.value = [props.groupId];

  // Focus page title

  await sleep();

  pageRelativeTitleElem.value?.focus();

  // Load recent group IDs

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

async function _createPage() {
  const parentPageId = pages.page?.id;

  if (parentPageId == null) {
    return;
  }

  try {
    if (pageRelativeTitle.value === '') {
      pageRelativeTitleElem.value?.focus();

      throw new Error('Please enter a page title.');
    }

    const response = await createPage({
      parentPageId,
      destGroupId: destGroupId.value,

      pageRelativeTitle: pageRelativeTitle.value,

      createGroup:
        destGroupId.value === 'new' ? groupCreation(group.value) : undefined,
    });

    dialogRef.value.ok(
      /* destGroupId.value === 'new' // Buggy, implement later
      ? `/groups/${request.groupId}`
      : */ `/pages/${response.pageId}`,
    );

    await pages.goToPage(response.pageId, { fromParent: true });

    showToast({
      message: pageCreatedMessage(response.numFreePages),
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
