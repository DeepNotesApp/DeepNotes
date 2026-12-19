<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Create new page</div>
      </div>
    </template>

    <template #body>
      <div
        style="padding: 0"
        class="relative"
      >
        <div
          style="display: flex"
          :style="{
            'flex-direction': horizontal ? 'row' : 'column',
          }"
        >
          <div style="padding: 20px; width: 260px">
            <TextField
              label="Page title"
              ref="pageRelativeTitleElem"
              v-model="pageRelativeTitle"
              :maxlength="maxPageTitleLength"
            />

            <Gap style="height: 16px" />

            <q-select
              label="Destination group"
              :options="groupOptions"
              option-label="name"
              option-value="id"
              filled
              emit-value
              map-options
              :model-value="destGroupId"
              @update:model-value="
                async (value) => {
                  if (value === 'new') {
                    groupName = pageRelativeTitle;
                    pageRelativeTitle = 'Main page';

                    await $nextTick();

                    groupNameElem?.$el.focus();
                  } else if (destGroupId === 'new') {
                    pageRelativeTitle = groupName;

                    await $nextTick();

                    pageRelativeTitleElem?.$el.focus();
                  }

                  destGroupId = value;
                }
              "
            />
          </div>

          <template v-if="destGroupId === 'new'">
            <Separator
              :orientation="horizontal ? 'vertical' : 'horizontal'"
              class="self-stretch data-[orientation=vertical]:h-auto"
            />

            <div style="padding: 20px; width: 260px">
              <div style="font-size: 20px; font-weight: bold">New group:</div>

              <Gap style="height: 8px" />

              <TextField
                ref="groupNameElem"
                label="Group name"
                v-model="groupName"
                :maxlength="maxGroupNameLength"
              />

              <Gap style="height: 16px" />

              <Checkbox
                label="Public for viewing"
                v-model="groupIsPublic"
              />

              <Gap style="height: 16px" />

              <Checkbox
                label="Password protected"
                v-model="groupIsPasswordProtected"
              />

              <template v-if="groupIsPasswordProtected">
                <Gap style="height: 16px" />

                <EvaluatedPasswordField
                  label="Group password"
                  autocomplete="new-password"
                  v-model="groupPassword"
                />
              </template>

              <Gap style="height: 16px" />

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
import { appRuntime } from 'src/core/app-runtime-state';
import { groupNames } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { selfUserName } from 'src/core/self-user-name';
import { authStore, uiStore } from 'src/core/stores';
import { createPage } from 'src/features/pages/api/create';
import { usePages } from 'src/features/pages/use-pages';
import Checkbox from 'src/shared/components/Checkbox.vue';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import EvaluatedPasswordField from 'src/shared/components/EvaluatedPasswordField.vue';
import Gap from 'src/shared/components/Gap.vue';
import TextField from 'src/shared/components/TextField.vue';
import { Separator } from 'src/shared/ui/separator';
import { $quasar } from 'src/shared/utils/helpers';
import { handleError } from 'src/shared/utils/misc';
import type { ComponentPublicInstance, Ref } from 'vue';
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
const pageRelativeTitleElem = ref<ComponentPublicInstance>();

const realtimeCtx = useRealtimeContext();

const groupIds = ref<string[]>([]);
const groupMemberRoles = ref<string[]>([]);

const groupOptions = computed(() => [
  { id: 'new', name: '(New group)' },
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
        return { id: groupId, name: groupName.text };
      }
    })
    .filter((item) => item != null),
]);

const destGroupId = ref('');

// Group creation

const groupName = ref('');
const groupNameElem = ref<ComponentPublicInstance>();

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

  pageRelativeTitleElem.value?.$el.focus();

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
      groupMemberName.value = await selfUserName().getAsync();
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
      pageRelativeTitleElem.value?.$el.focus();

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

    $quasar().notify({
      message:
        'Page created successfully.' +
        (response.numFreePages != null
          ? ` (${response.numFreePages + 1}/50)`
          : ''),
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
