<template>
  <DeepBtn
    label="Enable password protection"
    color="primary"
    @click="enablePasswordProtection()"
  />
</template>

<script setup lang="ts">
import { $quasar } from 'src/core/helpers';
import { enableGroupPasswordProtection } from 'src/features/groups/api/password/enable';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { inject } from 'vue';

import EnablePasswordDialog from './EnablePasswordDialog.vue';

const groupId = inject<string>('groupId')!;

async function enablePasswordProtection() {
  try {
    const groupPassword = await asyncDialog<string>({
      component: EnablePasswordDialog,
    });

    await enableGroupPasswordProtection({
      groupId,
      groupPassword,
    });

    $quasar().notify({
      message: 'Group password protection enabled successfully.',
      color: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
