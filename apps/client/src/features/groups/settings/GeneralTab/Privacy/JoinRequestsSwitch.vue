<template>
  <Switch
    label="Allow join requests"
    hint="People who find a page of the group can ask to join it."
    :model-value="
      appRuntime.realtime.globalCtx.hget(
        'group',
        groupId,
        'are-join-requests-allowed',
      )
    "
    @update:model-value="setJoinRequestsAllowed"
  />
</template>

<script setup lang="ts">
import { appRuntime } from 'src/core/app-runtime-state';
import { trpcClient } from 'src/core/trpc';
import Switch from 'src/shared/ui/form/Switch.vue';
import { showToast } from 'src/shared/ui/toast';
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
      showToast({
        message: 'Join requests are now enabled in this group.',
        type: 'positive',
      });
    } else {
      showToast({
        message: 'Join requests are now disabled in this group.',
        type: 'positive',
      });
    }
  } catch (error) {
    handleError(error);
  }
}
</script>
