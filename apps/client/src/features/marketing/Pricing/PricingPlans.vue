<template>
  <div class="plans">
    <PlanCard
      v-for="plan in PLANS"
      :key="plan.id"
      :plan="plan"
      :billing-frequency="billingFrequency"
      :currency="currency"
    >
      <slot :plan="plan"></slot>
    </PlanCard>
  </div>
</template>

<script setup lang="ts">
import type { Currency } from '@deeplib/misc';

import PlanCard from './PlanCard.vue';
import { PLANS } from './plans';

// Both plans side by side. What the button of each does is up to the page.
defineProps<{
  billingFrequency: 'monthly' | 'yearly';
  currency: Currency;
}>();
</script>

<style scoped>
.plans {
  display: grid;
  gap: 20px;
  max-width: 720px;
  margin: 0 auto;
}

@media (min-width: 720px) {
  .plans {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
