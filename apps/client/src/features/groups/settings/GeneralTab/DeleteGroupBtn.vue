<template>
  <DeepBtn
    label="Delete group"
    color="negative"
    @click="_deleteGroup()"
  />
</template>

<script setup lang="ts">
import { $quasar } from 'src/core/helpers';
import { deleteGroup } from 'src/features/groups/api/deletion/delete';
import { deleteGroupPermanently } from 'src/features/groups/api/deletion/delete-permanently';
import type CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import DeletionDialog from 'src/shared/components/DeletionDialog.vue';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { inject } from 'vue';

const groupId = inject<string>('groupId')!;

const dialog = inject<Ref<InstanceType<typeof CustomDialog>>>('dialog')!;

async function _deleteGroup() {
  try {
    const { deletePermanently } = await asyncDialog({
      component: DeletionDialog,
      componentProps: { subject: 'group' },
    });

    if (deletePermanently) {
      await deleteGroupPermanently({ groupId });
    } else {
      await deleteGroup({ groupId });
    }

    $quasar().notify({
      message: 'Group deleted successfully.',
      color: 'positive',
    });

    dialog.value.onDialogOK();
  } catch (error) {
    handleError(error);
  }
}
</script>
