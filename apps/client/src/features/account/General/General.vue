<template>
  <SettingsSection
    title="Email"
    description="The address you log in with. Changing it logs you out of all devices."
  >
    <ChangeEmail />
  </SettingsSection>

  <SettingsSection
    title="Delete account"
    description="Permanently delete your account and everything in it."
    danger
  >
    <DeleteAccount />
  </SettingsSection>

  <LoadingOverlay v-if="loading" />
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted, ref } from 'vue';

import SettingsSection from '../SettingsSection.vue';
import ChangeEmail from './ChangeEmail.vue';
import DeleteAccount from './DeleteAccount.vue';

useMeta(() => ({
  title: 'General - Account - DeepNotes',
}));

const loading = ref(true);

onMounted(async () => {
  await watchUntilTrue(() => !appRuntime.realtime.globalCtx.loading);

  loading.value = false;
});
</script>
