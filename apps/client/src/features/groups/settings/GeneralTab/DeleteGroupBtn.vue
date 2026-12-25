<template>
  <Button
    variant="destructive-outline"
    @click="_deleteGroup()"
  >
    Delete group
  </Button>
</template>

<script setup lang="ts">
import { deleteGroup } from 'src/features/groups/api/deletion/delete';
import { deleteGroupPermanently } from 'src/features/groups/api/deletion/delete-permanently';
import Button from 'src/shared/ui/button/Button.vue';
import { askDialog } from 'src/shared/ui/dialog';
import DeletionDialog from 'src/shared/ui/dialog/DeletionDialog.vue';
import type Dialog from 'src/shared/ui/dialog/Dialog.vue';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';

const groupId = injectStrict<string>('groupId');

const dialog = injectStrict<Ref<InstanceType<typeof Dialog>>>('dialog');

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

    dialog.value.ok();
  } catch (error) {
    handleError(error);
  }
}
</script>
