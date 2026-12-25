<template>
  <CustomDialog
    ref="dialogRef"
    card-style="width: 260px"
  >
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
          >Change user role</DialogTitle
        >
      </div>
    </template>

    <template #body>
      <div class="relative p-5">
        <SelectField
          :options="manageableRoles"
          placeholder="(Select a role)"
          dense
          v-model="role"
        />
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
          @click.prevent="changeRole()"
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
import { changeUserRole } from 'src/features/groups/api/change-user-role';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import SelectField from 'src/shared/components/SelectField.vue';
import { showToast } from 'src/shared/ui/toast';
import { runBulkAction } from 'src/shared/utils/bulk-action';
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

const role = ref<GroupRoleID | null>(null);

async function changeRole() {
  try {
    const newRole = role.value;

    if (newRole == null) {
      throw new Error('Please select a role.');
    }

    await runBulkAction(
      props.userIds.slice(),
      async (userId) => {
        await changeUserRole({
          groupId: props.groupId,
          patientId: userId,
          role: newRole,
        });
      },
      {
        noun: 'user role',
        verb: 'change',
        past: 'changed',
        progress: 'Changing user roles...',
      },
      showToast,
    );

    dialogRef.value.onDialogOK();
  } catch (error) {
    handleError(error);
  }
}
</script>
