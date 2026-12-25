<template>
  <DeepBtn
    label="Rotate encryption keys"
    color="primary"
    @click="_rotateGroupKeys()"
  />
</template>

<script setup lang="ts">
import { rotateGroupKeys } from 'src/features/groups/api/key-rotation';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function _rotateGroupKeys() {
  try {
    await confirmDialog({
      title: 'Rotate encryption keys',
      message: 'Are you sure you want to rotate the group encryption keys?',
    });

    await rotateGroupKeys({ groupId });
  } catch (error) {
    handleError(error);
  }
}
</script>
