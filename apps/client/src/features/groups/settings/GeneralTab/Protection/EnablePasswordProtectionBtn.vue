<template>
  <Button
    variant="outline"
    @click="enablePasswordProtection()"
  >
    Enable password protection
  </Button>
</template>

<script setup lang="ts">
import { enableGroupPasswordProtection } from 'src/features/groups/api/password/enable';
import Button from 'src/shared/ui/button/Button.vue';
import { askDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

import EnablePasswordDialog from './EnablePasswordDialog.vue';

const groupId = injectStrict<string>('groupId');

async function enablePasswordProtection() {
  try {
    const groupPassword = await askDialog<string>(EnablePasswordDialog);

    await enableGroupPasswordProtection({
      groupId,
      groupPassword,
    });

    showToast({
      message: 'Group password protection enabled successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
