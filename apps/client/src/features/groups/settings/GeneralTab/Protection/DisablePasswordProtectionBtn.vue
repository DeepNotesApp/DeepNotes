<template>
  <DeepBtn
    label="Disable password protection"
    color="negative"
    @click="disablePasswordProtection()"
  />
</template>

<script setup lang="ts">
import { disableGroupPasswordProtection } from 'src/features/groups/api/password/disable';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { promptDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function disablePasswordProtection() {
  try {
    const groupPassword = await promptDialog({
      title: 'Disable password protection',
      message: 'Enter the group password:',
      type: 'password',
      autocomplete: 'off',
    });

    await disableGroupPasswordProtection({
      groupId,
      groupPassword,
    });

    showToast({
      message: 'Group password protection disabled successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
