<template>
  <DeepBtn
    label="Delete group"
    color="negative"
    @click="_deleteGroup()"
  />
</template>

<script setup lang="ts">
import { deleteGroup } from 'src/features/groups/api/deletion/delete';
import { deleteGroupPermanently } from 'src/features/groups/api/deletion/delete-permanently';
import type CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import DeletionDialog from 'src/shared/components/DeletionDialog.vue';
import { askDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';

const groupId = injectStrict<string>('groupId');

const dialog = injectStrict<Ref<InstanceType<typeof CustomDialog>>>('dialog');

async function _deleteGroup() {
  try {
    const { deletePermanently } = await askDialog<{
      deletePermanently: boolean;
    }>(DeletionDialog, {
      subject: 'group',
    });

    if (deletePermanently) {
      await deleteGroupPermanently({ groupId });
    } else {
      await deleteGroup({ groupId });
    }

    showToast({
      message: 'Group deleted successfully.',
      type: 'positive',
    });

    dialog.value.onDialogOK();
  } catch (error) {
    handleError(error);
  }
}
</script>
