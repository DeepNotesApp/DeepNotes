<template>
  <DeepBtn
    label="Enable password protection"
    color="primary"
    @click="enablePasswordProtection()"
  />
</template>

<script setup lang="ts">
import { enableGroupPasswordProtection } from 'src/features/groups/api/password/enable';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

import EnablePasswordDialog from './EnablePasswordDialog.vue';

const groupId = injectStrict<string>('groupId');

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
