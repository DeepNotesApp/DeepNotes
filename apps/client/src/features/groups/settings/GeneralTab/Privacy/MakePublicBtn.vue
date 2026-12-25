<template>
  <DeepBtn
    label="Make group public"
    color="negative"
    @click="makePublic"
  />
</template>

<script setup lang="ts">
import { makeGroupPublic } from 'src/features/groups/api/privacy/make-public';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function makePublic() {
  try {
    await confirmDialog({
      title: 'Make group public',
      message: 'Are you sure you want to make this group public?',
    });

    await makeGroupPublic({ groupId });

    showToast({
      message: 'Group is now public.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
