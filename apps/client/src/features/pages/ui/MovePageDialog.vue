<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <DialogTitle
        as="div"
        class="relative px-5 py-3 text-xl/8 font-medium"
        >Move page</DialogTitle
      >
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
            <SelectField
              label="Destination group"
              :options="groupOptions"
              v-model="destGroupId"
            />

            <Gap class="h-4" />

            <Checkbox
              label="Set as group's main page"
              :disable="destGroupId === 'new'"
              :model-value="setAsMainPage || destGroupId === 'new'"
              @update:model-value="(value) => (setAsMainPage = value)"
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
          @click.prevent="_movePage()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { maxGroupNameLength, maxNameLength, rolesMap } from '@deeplib/misc';
import { BREAKPOINT_MD_MIN } from '@stdlib/misc';
import { DialogTitle } from 'reka-ui';
import { appRuntime } from 'src/core/app-runtime-state';
import { groupNames } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { prefillUserName } from 'src/core/self-user-name';
import { authStore, uiStore } from 'src/core/stores';
import type { movePage } from 'src/features/pages/api/move';
import Checkbox from 'src/shared/components/Checkbox.vue';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import EvaluatedPasswordField from 'src/shared/components/EvaluatedPasswordField.vue';
import Gap from 'src/shared/components/Gap.vue';
import SelectField from 'src/shared/components/SelectField.vue';
import TextField from 'src/shared/components/TextField.vue';
import { Separator } from 'src/shared/ui/separator';
import type { Ref } from 'vue';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{
  groupId: string;
}>();

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const horizontal = computed(() => uiStore().width >= BREAKPOINT_MD_MIN);

const groupIds = ref<string[]>([]);
const groupMemberRoles = ref<string[]>([]);
const destGroupId = ref<string>();

const setAsMainPage = ref(false);

// Group creation

const groupName = ref('');
const groupNameElem = ref<InstanceType<typeof TextField>>();

const groupIsPublic = ref(false);

const groupIsPasswordProtected = ref(false);
const groupPassword = ref('');

const groupMemberName = ref('');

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
      await prefillUserName(groupMemberName);
    })(),
  ]);
});

async function _movePage() {
  if (destGroupId.value == null) {
    return;
  }

  dialogRef.value.onDialogOK({
    destGroupId: destGroupId.value,
    setAsMainPage: setAsMainPage.value,

    ...(destGroupId.value === 'new'
      ? {
          groupCreation: {
            groupName: groupName.value,
            groupMemberName: groupMemberName.value,
            groupIsPublic: groupIsPublic.value,
            groupPassword: groupIsPasswordProtected.value
              ? groupPassword.value
              : undefined,
          },
        }
      : {}),
  } as Parameters<typeof movePage>[0]);
}
</script>
