<template>
  <Dialog
    ref="dialogRef"
    title="Change role"
    submit="Change role"
    @submit="changeRole()"
  >
    <SelectField
      v-model="role"
      label="Role"
      :options="manageableRoles"
      placeholder="Select a role"
    />
  </Dialog>
</template>

<script setup lang="ts">
import type { GroupRoleID } from '@deeplib/misc';
import { canManageRole } from '@deeplib/misc';
import { roles } from '@deeplib/misc';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { changeUserRole } from 'src/features/groups/api/change-user-role';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import SelectField from 'src/shared/ui/form/SelectField.vue';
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

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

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

    dialogRef.value.ok();
  } catch (error) {
    handleError(error);
  }
}
</script>
