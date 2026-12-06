<template>
  <DeepBtn
    label="Make group private"
    color="secondary"
    @click="makePrivate"
  />
</template>

<script setup lang="ts">
import { makeGroupPrivate } from 'src/features/groups/api/privacy/make-private';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function makePrivate() {
  try {
    await asyncDialog({
      title: 'Make group private',
      message: 'Are you sure you want to make this group private?',

      focus: 'cancel',

      ok: { label: 'Yes', flat: true, color: 'negative' },
      cancel: { label: 'No', flat: true, color: 'primary' },
    });

    await makeGroupPrivate({ groupId });

    $quasar().notify({
      message: 'Group is now private.',
      color: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
