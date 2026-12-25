<template>
  <CustomDialog
    ref="dialogRef"
    card-style="width: 240px"
  >
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
          >Accept join request</DialogTitle
        >
      </div>
    </template>

    <template #body>
      <div class="relative p-5 pt-4">
        Target role:

        <Gap class="h-2" />

        <SelectField
          :options="manageableRoles"
          placeholder="(Select a role)"
          dense
          v-model="targetRole"
        />

        <div class="pt-3 text-[0.8125rem] leading-snug text-muted-foreground">
          People on the free plan can read. Editing notes needs Pro.
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Cancel"
          color="negative"
          @click="dialogRef.onDialogCancel()"
        />
        <DeepBtn
          label="Ok"
          type="submit"
          flat
          color="primary"
          @click.prevent="_acceptJoinRequest()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import type { GroupRoleID } from '@deeplib/misc';
import { canManageRole } from '@deeplib/misc';
import { roles } from '@deeplib/misc';
import { DialogTitle } from 'reka-ui';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { acceptJoinRequest } from 'src/features/groups/api/join-requests/accept';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import SelectField from 'src/shared/components/SelectField.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const props = defineProps<{
  groupId: string;
  userIds: string[];
}>();

const realtimeCtx = useRealtimeContext();

const manageableRoles = computed(() => {
  const selfGroupRole = realtimeCtx.hget(
    'group-member',
    `${props.groupId}:${authStore().userId}`,
    'role',
  );

  const result = [];

  for (const role of roles()) {
    if (canManageRole(selfGroupRole, role.id)) {
      result.push({
        value: role.id,
        label: role.name,
        description: role.description,
      });
    }
  }

  return result;
});

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const targetRole = ref<GroupRoleID | null>(null);

async function _acceptJoinRequest() {
  try {
    if (targetRole.value == null) {
      throw new Error('Please select a role.');
    }

    for (const userId of props.userIds) {
      await acceptJoinRequest({
        groupId: props.groupId,
        patientId: userId,
        targetRole: targetRole.value,
      });
    }

    dialogRef.value.onDialogOK();
  } catch (error) {
    handleError(error);
  }
}
</script>
