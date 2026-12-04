<template>
  <q-page>
    <ResponsiveContainer>
      <section class="page-section">
        <h1 class="display-title">Pricing Plans</h1>

        <p class="page-subtitle">Start for free. Upgrade when you need more.</p>

        <div class="toggle">
          <BillingFrequencyToggle v-model="billingFrequency" />
        </div>

        <PricingPlans :billing-frequency="billingFrequency">
          <template #default="{ plan }">
            <template v-if="plan.id === 'basic'">
              <Button
                v-if="!authStore().loggedIn"
                :as="RouterLink"
                variant="outline"
                :to="{ name: 'register' }"
              >
                Get started
              </Button>

              <Button
                v-else
                variant="outline"
                disabled
              >
                {{ currentPlan !== 'pro' ? 'Current plan' : 'Included' }}
              </Button>
            </template>

            <template v-else>
              <Button
                v-if="!authStore().loggedIn"
                :as="RouterLink"
                :to="{ name: 'register', query: { plan: 'pro' } }"
              >
                Choose Pro
              </Button>

              <Button
                v-else-if="currentPlan !== 'pro'"
                @click="createCheckoutSession()"
              >
                Choose Pro
              </Button>

              <Button
                v-else
                @click="createPortalSession()"
              >
                Manage subscription
              </Button>
            </template>
          </template>
        </PricingPlans>
      </section>
    </ResponsiveContainer>

    <ViewportLoadingOverlay v-if="loading" />
  </q-page>
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { handleError } from 'src/code/utils/misc';
import Button from 'src/ui/button/Button.vue';
import { RouterLink } from 'vue-router';

import PricingPlans from './PricingPlans.vue';

useMeta(() => ({
  title: 'Pricing - DeepNotes',
}));

const billingFrequency = ref<'monthly' | 'yearly'>('monthly');

const currentPlan = computed(() =>
  internals.realtime.globalCtx.hget('user', authStore().userId, 'plan'),
);

const loading = ref(true);

onMounted(async () => {
  await watchUntilTrue(() => !internals.realtime.globalCtx.loading);

  loading.value = false;
});

async function createCheckoutSession() {
  try {
    const { checkoutSessionUrl } =
      await trpcClient.users.account.stripe.createCheckoutSession.mutate({
        billingFrequency: billingFrequency.value,
      });

    window.open(checkoutSessionUrl, '_blank');
  } catch (error) {
    handleError(error);
  }
}

async function createPortalSession() {
  try {
    const { portalSessionUrl } =
      await trpcClient.users.account.stripe.createPortalSession.mutate();

    window.open(portalSessionUrl, '_blank');
  } catch (error) {
    handleError(error);
  }
}
</script>

<style scoped>
.page-section {
  padding: 96px 0 128px;
  text-align: center;
}

.page-subtitle {
  margin: 12px 0 32px;
  color: var(--muted-foreground);
  font-size: 1.0625rem;
}

.toggle {
  margin-bottom: 40px;
}
</style>
