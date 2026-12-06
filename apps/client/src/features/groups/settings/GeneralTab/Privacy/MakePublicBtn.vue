<template>
  <DeepBtn
    label="Make group public"
    color="negative"
    @click="makePublic"
  />
</template>

<script setup lang="ts">
import { $quasar } from 'src/core/helpers';
import { makeGroupPublic } from 'src/features/groups/api/privacy/make-public';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { inject } from 'vue';

const groupId = inject<string>('groupId')!;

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
