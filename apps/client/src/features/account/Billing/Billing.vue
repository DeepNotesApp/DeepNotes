<template>
  <SettingsSection
    title="Subscription"
    description="Your plan and payments."
  >
    <div>
      <Button
        variant="outline"
        v-if="
          appRuntime.realtime.globalCtx.hget(
            'user',
            authStore().userId,
            'plan',
          ) !== 'pro'
        "
        :to="{ name: 'pricing' }"
      >
        See subscription plans
      </Button>

      <Button
        v-else
        type="submit"
        @click="manageSubscription()"
      >
        Manage subscription
      </Button>
    </div>
  </SettingsSection>

  <LoadingOverlay v-if="loading" />
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import Button from 'src/shared/ui/button/Button.vue';
import LoadingOverlay from 'src/shared/ui/spinner/LoadingOverlay.vue';
import { handleError } from 'src/shared/utils/misc';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted, ref } from 'vue';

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
