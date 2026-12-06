<template>
  <SettingsSection
    title="Change password"
    description="Choose a new password for logging in."
  >
    <ChangePassword />
  </SettingsSection>

  <SettingsSection
    title="Two-factor authentication"
    description="Add a second step to logging in."
  >
    <TwoFactorAuth />
  </SettingsSection>

  <SettingsSection
    title="Encryption keys"
    description="Replace your encryption keys with new ones."
  >
    <RotateKeys />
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
import ChangePassword from './ChangePassword.vue';
import RotateKeys from './RotateKeys.vue';
import TwoFactorAuth from './TwoFactorAuth/TwoFactorAuth.vue';

useMeta(() => ({
  title: 'Security - Account - DeepNotes',
}));

const loading = ref(true);

onMounted(async () => {
  await watchUntilTrue(() => !appRuntime.realtime.globalCtx.loading);

  loading.value = false;
});
</script>
