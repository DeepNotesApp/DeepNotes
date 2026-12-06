<template>
  <SettingsSection
    title="Subscription"
    description="Your plan and payments."
  >
    <div>
      <DeepBtn
        v-if="
          appRuntime.realtime.globalCtx.hget(
            'user',
            authStore().userId,
            'plan',
          ) !== 'pro'
        "
        label="See subscription plans"
        color="primary"
        :to="{ name: 'pricing' }"
      />

      <DeepBtn
        v-else
        label="Manage subscription"
        color="secondary"
        type="submit"
        @click="manageSubscription()"
      />
    </div>
  </SettingsSection>

  <LoadingOverlay v-if="loading" />
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/code/app-runtime-state';
import { handleError } from 'src/code/utils/misc';

import SettingsSection from '../SettingsSection.vue';

useMeta(() => ({
  title: 'Billing - Account - DeepNotes',
}));

const loading = ref(true);

onMounted(async () => {
  await watchUntilTrue(() => !appRuntime.realtime.globalCtx.loading);

  loading.value = false;
});

async function manageSubscription() {
  try {
    await createPortalSession();
  } catch (error) {
    handleError(error);
  }
}

async function createPortalSession() {
  const { portalSessionUrl } =
    await trpcClient.users.account.stripe.createPortalSession.mutate();

  window.open(portalSessionUrl, '_blank');
}
</script>
