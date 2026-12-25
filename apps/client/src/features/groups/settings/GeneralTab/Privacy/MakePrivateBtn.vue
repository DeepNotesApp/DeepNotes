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
import { confirmDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function makePrivate() {
  try {
    await confirmDialog({
      title: 'Make group private',
      message: 'Are you sure you want to make this group private?',
    });

    await makeGroupPrivate({ groupId });

    showToast({
      message: 'Group is now private.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
