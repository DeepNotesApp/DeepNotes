<template>
  <DeepBtn
    label="Disable password protection"
    color="negative"
    @click="disablePasswordProtection()"
  />
</template>

<script setup lang="ts">
import { disableGroupPasswordProtection } from 'src/code/areas/api-interface/groups/password/disable';
import { $quasar } from 'src/code/helpers';
import { asyncDialog, handleError } from 'src/code/utils/misc';
import { inject } from 'vue';

const groupId = inject<string>('groupId')!;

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
        attrs: { autocomplete: 'off' },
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
