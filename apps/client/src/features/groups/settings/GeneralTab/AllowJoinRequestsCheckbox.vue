<template>
  <Checkbox
    @update:model-value="(value) => setJoinRequestsAllowed(value)"
    :model-value="
      appRuntime.realtime.globalCtx.hget(
        'group',
        groupId,
        'are-join-requests-allowed',
      )
    "
    label="Allow join requests"
  />
</template>

<script setup lang="ts">
import { appRuntime } from 'src/core/app-runtime-state';
import { trpcClient } from 'src/core/trpc';
import Checkbox from 'src/shared/components/Checkbox.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function setJoinRequestsAllowed(value: boolean) {
  try {
    await trpcClient.groups.privacy.setJoinRequestsAllowed.mutate({
      groupId,

      areJoinRequestsAllowed: value,
    });

    if (value) {
      $quasar().notify({
        message: 'Join requests are now enabled in this group.',
        type: 'positive',
      });
    } else {
      $quasar().notify({
        message: 'Join requests are now disabled in this group.',
        type: 'positive',
      });
    }
  } catch (error) {
    handleError(error);
  }
}
</script>
