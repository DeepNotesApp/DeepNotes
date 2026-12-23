<template>
  <q-page>
    <ResponsiveContainer>
      <section class="page-section">
        <h1 class="display-title">Pricing Plans</h1>

        <p class="page-subtitle">
          Free for your own notes. Pro to share them and keep history.
        </p>

        <div class="toggle">
          <BillingFrequencyToggle v-model="billingFrequency" />
        </div>

        <CurrencySwitch
          class="currency"
          :model-value="currency"
          @update:model-value="choose"
        />

        <PricingPlans
          :billing-frequency="billingFrequency"
          :currency="currency"
        >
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

      <section class="block">
        <h2 class="block-title">Compare plans</h2>

        <div class="table-wrap">
          <table class="compare">
            <thead>
              <tr>
                <th></th>
                <th>Basic</th>
                <th>Pro</th>
              </tr>
            </thead>

            <tbody>
              <tr
                v-for="row in COMPARISON"
                :key="row.label"
              >
                <th scope="row">{{ row.label }}</th>

                <td
                  v-for="column in COLUMNS"
                  :key="column"
                >
                  <AppIcon
                    v-if="row[column] === true"
                    name="mdi-check"
                    class="yes"
                    aria-label="Included"
                  />
                  <span
                    v-else-if="row[column] === false"
                    class="no"
                    aria-label="Not included"
                  >
                    –
                  </span>
                  <template v-else>{{ row[column] }}</template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="last block">
        <h2 class="block-title">Questions</h2>

        <dl class="faq">
          <div
            v-for="item in FAQ"
            :key="item.question"
          >
            <dt>{{ item.question }}</dt>
            <dd>{{ item.answer }}</dd>
          </div>
        </dl>
      </section>
    </ResponsiveContainer>

    <ViewportLoadingOverlay v-if="loading" />
  </q-page>
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { appStorages } from 'src/core/app-storages';
import ViewportLoadingOverlay from 'src/core/components/ViewportLoadingOverlay.vue';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import AppIcon from 'src/shared/components/AppIcon.vue';
import BillingFrequencyToggle from 'src/shared/components/BillingFrequencyToggle.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import Button from 'src/shared/ui/button/Button.vue';
import { handleError } from 'src/shared/utils/misc';
import { useMeta } from 'src/shared/utils/use-meta';
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';

import { createCurrencyChoice } from './currency-choice';
import CurrencySwitch from './CurrencySwitch.vue';
import { COMPARISON, FAQ } from './plans';
import PricingPlans from './PricingPlans.vue';

useMeta(() => ({
  title: 'Pricing - DeepNotes',
  meta: {
    description: {
      name: 'description',
      content:
        'DeepNotes is free for personal notes. Pro adds unlimited pages, shared groups with realtime collaboration, and page history. Every plan is end-to-end encrypted.',
    },
  },
}));

const COLUMNS = ['basic', 'pro'] as const;

const billingFrequency = ref<'monthly' | 'yearly'>('monthly');

const { currency, choose, load } = createCurrencyChoice({
  storage: () => appStorages.local,
  detect: () => trpcClient.users.account.stripe.visitorCurrency.query(),
});

const currentPlan = computed(() =>
  appRuntime.realtime.globalCtx.hget('user', authStore().userId, 'plan'),
);

const loading = ref(true);

onMounted(async () => {
  void load();

  await watchUntilTrue(() => !appRuntime.realtime.globalCtx.loading);

  loading.value = false;
});

async function createCheckoutSession() {
  try {
    const { checkoutSessionUrl } =
      await trpcClient.users.account.stripe.createCheckoutSession.mutate({
        billingFrequency: billingFrequency.value,
        currency: currency.value,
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

<style lang="scss" scoped>
.page-section {
  padding: 96px 0 0;
  text-align: center;
}

.page-subtitle {
  margin: 12px 0 32px;
  color: var(--muted-foreground);
  font-size: 1.0625rem;
}

.toggle {
  margin-bottom: 16px;
}
.currency {
  margin-bottom: 32px;
}
.block {
  margin: 112px auto 0;
  max-width: 720px;
  &.last {
    margin-bottom: 128px;
  }
}
.block-title {
  margin: 0 0 24px;
  font-size: 1.5rem;
  font-weight: 650;
  letter-spacing: -0.02em;
}
.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 2px);
}
.compare {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  th,
  td {
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
    text-align: center;
    font-weight: 400;
  }
  thead th {
    color: var(--muted-foreground);
    font-weight: 600;
  }
  tbody th {
    text-align: left;
  }
  tbody tr:last-child > * {
    border-bottom: 0;
  }
  td:nth-child(3),
  thead th:nth-child(3) {
    background: var(--muted);
  }
  thead th:nth-child(3) {
    color: var(--foreground);
  }
}
.yes {
  color: var(--foreground);
}
.no {
  color: var(--muted-foreground);
}
.faq {
  margin: 0;
  display: grid;
  gap: 28px;
  dt {
    font-weight: 600;
  }
  dd {
    margin: 6px 0 0;
    color: var(--muted-foreground);
    line-height: 1.6;
  }
}
</style>
