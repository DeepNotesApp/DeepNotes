<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
          >Create new page</DialogTitle
        >
      </div>
    </template>

    <template #body>
      <div class="relative p-0">
        <div
          class="flex"
          :style="{
            'flex-direction': horizontal ? 'row' : 'column',
          }"
        >
          <div class="w-65 p-5">
            <TextField
              label="Page title"
              ref="pageRelativeTitleElem"
              v-model="pageRelativeTitle"
              :maxlength="maxPageTitleLength"
            />

            <Gap class="h-4" />

            <SelectField
              label="Destination group"
              :options="groupOptions"
              :model-value="destGroupId"
              @update:model-value="onGroupChange"
              @close-auto-focus="onGroupChosen"
            />
          </div>

          <template v-if="destGroupId === 'new'">
            <Separator
              :orientation="horizontal ? 'vertical' : 'horizontal'"
              class="self-stretch data-[orientation=vertical]:h-auto"
            />

            <div class="w-65 p-5">
              <div
                class="font-bold"
                style="font-size: 20px"
              >
                New group:
              </div>

              <Gap class="h-2" />

              <TextField
                ref="groupNameElem"
                label="Group name"
                v-model="groupName"
                :maxlength="maxGroupNameLength"
              />

              <Gap class="h-4" />

              <Checkbox
                label="Public for viewing"
                v-model="groupIsPublic"
              />

              <Gap class="h-4" />

              <Checkbox
                label="Password protected"
                v-model="groupIsPasswordProtected"
              />

              <template v-if="groupIsPasswordProtected">
                <Gap class="h-4" />

                <EvaluatedPasswordField
                  label="Group password"
                  autocomplete="new-password"
                  v-model="groupPassword"
                />
              </template>

              <Gap class="h-4" />

              <TextField
                label="Your display name in this group"
                v-model="groupMemberName"
                :maxlength="maxNameLength"
              />
            </div>
          </template>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Cancel"
          color="primary"
          @click="dialogRef.onDialogCancel()"
        />
        <DeepBtn
          label="Ok"
          type="submit"
          flat
          color="primary"
          @click.prevent="_createPage()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import {
  maxGroupNameLength,
  maxNameLength,
  maxPageTitleLength,
  rolesMap,
} from '@deeplib/misc';
import { BREAKPOINT_MD_MIN, sleep } from '@stdlib/misc';
import { DialogTitle } from 'reka-ui';
import { appRuntime } from 'src/core/app-runtime-state';
import { groupNames } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { prefillUserName } from 'src/core/self-user-name';
import { authStore, uiStore } from 'src/core/stores';
import { createPage } from 'src/features/pages/api/create';
import { pageCreatedMessage } from 'src/features/pages/created-message';
import { usePages } from 'src/features/pages/use-pages';
import Checkbox from 'src/shared/components/Checkbox.vue';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import EvaluatedPasswordField from 'src/shared/components/EvaluatedPasswordField.vue';
import Gap from 'src/shared/components/Gap.vue';
import SelectField from 'src/shared/components/SelectField.vue';
import TextField from 'src/shared/components/TextField.vue';
import { Separator } from 'src/shared/ui/separator';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, onMounted, ref } from 'vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const props = defineProps<{
  initialPageTitle: string;
  /** The group of the page the new one is made from. */
  groupId: string;
}>();

const horizontal = computed(() => uiStore().width >= BREAKPOINT_MD_MIN);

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
let fieldToFocus: Ref<InstanceType<typeof TextField> | undefined> | undefined;

function onGroupChange(value: string) {
  if (value === 'new') {
    groupName.value = pageRelativeTitle.value;
    pageRelativeTitle.value = 'Main page';
    fieldToFocus = groupNameElem;
  } else if (destGroupId.value === 'new') {
    pageRelativeTitle.value = groupName.value;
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

const groupName = ref('');
const groupNameElem = ref<InstanceType<typeof TextField>>();

const groupIsPublic = ref(false);

const groupIsPasswordProtected = ref(false);
const groupPassword = ref('');

const groupMemberName = ref('');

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
      await prefillUserName(groupMemberName);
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
        destGroupId.value === 'new'
          ? {
              groupName: groupName.value,
              groupMemberName: groupMemberName.value,
              groupIsPublic: groupIsPublic.value,
              groupPassword: groupIsPasswordProtected.value
                ? groupPassword.value
                : undefined,
            }
          : undefined,
    });

    dialogRef.value.onDialogOK(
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
