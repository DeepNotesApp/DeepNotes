<template>
  <Switch
    label="Public for viewing"
    hint="Anyone with the link can read its pages."
    :model-value="
      appRuntime.realtime.globalCtx.hget('group', groupId, 'is-public')
    "
    @update:model-value="(value) => (value ? makePublic() : makePrivate())"
  />
</template>

<script setup lang="ts">
import { appRuntime } from 'src/core/app-runtime-state';
import { makeGroupPrivate } from 'src/features/groups/api/privacy/make-private';
import { makeGroupPublic } from 'src/features/groups/api/privacy/make-public';
import { confirmDialog } from 'src/shared/ui/dialog';
import Switch from 'src/shared/ui/form/Switch.vue';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function makePublic() {
  try {
    await confirmDialog({
      title: 'Make group public',
      message: 'Are you sure you want to make this group public?',
      confirm: 'Make public',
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

async function makePrivate() {
  try {
    await confirmDialog({
      title: 'Make group private',
      message: 'Are you sure you want to make this group private?',
      confirm: 'Make private',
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
