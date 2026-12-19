<template>
  <CustomDialog
    ref="dialogRef"
    card-style="width: 260px"
  >
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Change user role</div>
      </div>
    </template>

    <template #body>
      <div
        style="padding: 20px"
        class="relative"
      >
        <q-select
          :options="manageableRoles"
          option-label="name"
          option-value="id"
          filled
          emit-value
          map-options
          dense
          v-model="role"
        >
          <template #selected>
            <template v-if="role">
              {{ rolesMap()[role].name }}
            </template>
            <template v-else>(Select a role)</template>
          </template>

          <template #option="scope">
            <q-item
              v-bind="scope.itemProps"
              style="max-width: 220px"
            >
              <ListItemSection>
                <ListItemLabel>{{ scope.opt.name }}</ListItemLabel>
                <ListItemLabel caption>{{
                  scope.opt.description
                }}</ListItemLabel>
              </ListItemSection>
            </q-item>
          </template>
        </q-select>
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
import { roles, rolesMap } from '@deeplib/misc';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { changeUserRole } from 'src/features/groups/api/change-user-role';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { runBulkAction } from 'src/shared/utils/bulk-action';
import { $quasar } from 'src/shared/utils/helpers';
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
      result.push(role);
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
      $quasar().notify,
    );

    dialogRef.value.onDialogOK();
  } catch (error) {
    handleError(error);
  }
}
</script>
