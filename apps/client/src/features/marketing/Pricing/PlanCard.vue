<template>
  <Card class="plan-card">
    <h3 class="title">{{ plan.title }}</h3>

    <div class="price">
      <span class="amount">{{ symbol }}{{ price }}</span>
      <span class="period">/ {{ period }}</span>
    </div>

    <p class="billing">
      <template v-if="free">Free forever</template>
      <template v-else-if="billingFrequency === 'yearly'">
        {{ symbol }}{{ formatPrice(plan.yearlyPrice[currency] / 12) }} / month,
        billed yearly
      </template>
      <template v-else>Billed monthly</template>
    </p>

    <slot></slot>

    <p class="includes">
      <template v-if="plan.previous == null">Includes</template>
      <template v-else>Everything in {{ plan.previous }}, plus</template>
    </p>

    <ul class="features">
      <li
        v-for="feature in plan.features"
        :key="feature.text"
      >
        <AppIcon :name="feature.icon" />

        {{ feature.text }}

        <q-icon
          v-if="feature.tooltip != null"
          name="mdi-help-circle"
          class="help icon-sm"
        >
          <q-tooltip
            anchor="top middle"
            self="bottom middle"
            :max-width="'220px'"
          >
            {{ feature.tooltip }}
          </q-tooltip>
        </q-icon>
      </li>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import { type Currency, CURRENCY_SYMBOLS } from '@deeplib/misc';
import AppIcon from 'src/shared/components/AppIcon.vue';
import Card from 'src/shared/ui/card/Card.vue';
import { computed } from 'vue';

import type { Plan } from './plans';

const props = defineProps<{
  plan: Plan;
  billingFrequency: 'monthly' | 'yearly';
  currency: Currency;
}>();

const yearly = computed(() => props.billingFrequency === 'yearly');

const free = computed(() => props.plan.monthlyPrice[props.currency] === 0);
const symbol = computed(() => CURRENCY_SYMBOLS[props.currency]);

// The free plan reads "0 / month" whichever is picked
const period = computed(() => (yearly.value && !free.value ? 'year' : 'month'));

const price = computed(() =>
  formatPrice(
    (yearly.value ? props.plan.yearlyPrice : props.plan.monthlyPrice)[
      props.currency
    ],
  ),
);

const formatPrice = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(2);
</script>

<style scoped>
.plan-card {
  display: flex;
  flex-direction: column;
  padding: 28px;
  text-align: left;
}

.title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
}

.price {
  margin-top: 16px;
}
.amount {
  font-size: 2.5rem;
  font-weight: 650;
  letter-spacing: -0.03em;
}
.period {
  margin-left: 4px;
  color: var(--muted-foreground);
}

/* The call to action fills the card */
:slotted(a),
:slotted(button) {
  width: 100%;
}

.billing {
  margin: 4px 0 24px;
  color: var(--muted-foreground);
  font-size: 13px;
}

.includes {
  margin: 28px 0 12px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
  color: var(--muted-foreground);
  font-size: 13px;
}

.features {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.features li {
  display: flex;
  align-items: center;
  gap: 10px;
}
.features .q-icon,
.features .app-icon {
  color: var(--muted-foreground);
}
.features .help {
  margin-left: -4px;
}
</style>
