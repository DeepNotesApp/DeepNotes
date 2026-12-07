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
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function disablePasswordProtection() {
  try {
    const groupPassword = await asyncDialog<string>({
      title: 'Disable password protection',
      message: 'Enter the group password:',
      color: 'primary',
      prompt: {
        type: 'password',
        model: '',
        filled: true,
        autocomplete: 'off',
      },
      style: {
        maxWidth: '350px',
      },
      cancel: true,
    });

    await disableGroupPasswordProtection({
      groupId,
      groupPassword,
    });

    $quasar().notify({
      message: 'Group password protection disabled successfully.',
      color: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
