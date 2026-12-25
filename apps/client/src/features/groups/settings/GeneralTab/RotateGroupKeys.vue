<template>
  <Button
    variant="outline"
    @click="_rotateGroupKeys()"
  >
    Rotate encryption keys
  </Button>
</template>

<script setup lang="ts">
import { rotateGroupKeys } from 'src/features/groups/api/key-rotation';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function _rotateGroupKeys() {
  try {
    await confirmDialog({
      title: 'Rotate encryption keys',
      message: 'Are you sure you want to rotate the group encryption keys?',
      confirm: 'Rotate keys',
    });

    await rotateGroupKeys({ groupId });
  } catch (error) {
    handleError(error);
  }
}
</script>
