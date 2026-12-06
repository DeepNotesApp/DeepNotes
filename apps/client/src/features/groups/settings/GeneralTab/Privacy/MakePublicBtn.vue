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
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function makePublic() {
  try {
    await asyncDialog({
      title: 'Make group public',
      message: 'Are you sure you want to make this group public?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await makeGroupPublic({ groupId });

    $quasar().notify({
      message: 'Group is now public.',
      color: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
