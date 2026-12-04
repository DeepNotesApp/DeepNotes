<template>
  <q-page>
    <ResponsiveContainer>
      <!-- Hero -->
      <section class="hero">
        <span class="badge">Open source · End-to-end encrypted</span>

        <h1 class="hero-title">Dive into your<br />note universe</h1>

        <p class="hero-text">
          An infinite canvas for your notes, with deep nesting and realtime
          collaboration. Encrypted on your device, so only you can read it.
        </p>

        <div
          v-if="!authStore().loggedIn"
          class="hero-actions"
        >
          <DeepBtn
            label="Get started for free"
            color="primary"
            class="hero-cta"
            :to="{ name: 'register' }"
          />

          <DeepBtn
            label="Read the whitepaper"
            flat
            class="hero-cta"
            :to="{ name: 'whitepaper' }"
          />
        </div>

        <div class="window hero-window">
          <ThemedImage
            base="/screenshots/canvas"
            alt="The DeepNotes canvas with four connected notes"
            :width="2880"
            :height="1800"
          />
        </div>
      </section>

      <!-- Features -->
      <section class="section">
        <h2 class="section-title">Everything a note universe needs</h2>

        <p class="section-text">
          Simple to start, with room to grow from a single note to a whole
          knowledge base.
        </p>

        <FeatureGrid />
      </section>

      <!-- Notes -->
      <section class="section showcase">
        <div class="showcase-text">
          <h2 class="section-title left">Simple, yet powerful notes</h2>

          <p class="section-text left">
            Double-click to create a note and explore the possibilities. Move,
            resize, colorize, and use containers to nest notes inside notes.
          </p>
        </div>

        <div class="window">
          <ThemedImage
            base="/screenshots/notes"
            alt="A selected note with its properties open in the sidebar"
            :width="2880"
            :height="1800"
          />
        </div>
      </section>

      <!-- Pricing -->
      <section class="section">
        <h2 class="section-title">Plans</h2>

        <p class="section-text">Start for free. Upgrade when you need more.</p>

        <div style="display: flex; justify-content: center">
          <BillingFrequencyToggle v-model="billingFrequency" />
        </div>

        <Gap style="height: 40px" />

        <PricingSection :billing-frequency="billingFrequency" />
      </section>

      <!-- Use cases -->
      <section class="section">
        <h2 class="section-title">Made for how you think</h2>

        <ul class="use-cases">
          <li
            v-for="useCase in USE_CASES"
            :key="useCase"
          >
            {{ useCase }}
          </li>
        </ul>
      </section>

      <section
        v-if="!authStore().loggedIn"
        class="section closing"
      >
        <h2 class="section-title">Ready to dive in?</h2>

        <DeepBtn
          label="Get started - It's free!"
          color="primary"
          class="hero-cta"
          :to="{ name: 'register' }"
        />
      </section>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import FeatureGrid from './FeatureGrid.vue';
import PricingSection from './PricingSection.vue';

const USE_CASES = [
  'Mind maps',
  'Diagrams',
  'Kanban boards',
  'Database diagrams',
  'Family trees',
  'Flashcards',
  'Cheat sheets',
  'Study notes',
];

const billingFrequency = ref<'monthly' | 'yearly'>('monthly');
</script>

<style lang="scss" scoped>
.hero {
  padding-top: 72px;

  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.badge {
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 4px 12px;
  background: var(--card);
  color: var(--muted-foreground);
  font-size: 0.8125rem;
}

.hero-title {
  margin: 24px 0 0;
  font-size: clamp(2.5rem, 6vw, 4rem);
  font-weight: 650;
  line-height: 1.08;
  letter-spacing: -0.035em;
}

.hero-text {
  margin: 20px 0 0;
  max-width: 560px;
  color: var(--muted-foreground);
  font-size: 1.125rem;
  line-height: 1.6;
}

.hero-actions {
  margin-top: 32px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
}

.hero-cta {
  padding: 12px 22px;
  font-size: 0.9375rem;
  font-weight: 600;
}

/* App screenshots sit in a window frame. box-shadow is disabled app-wide
   (App.vue), so the depth comes from a border and a drop-shadow filter. */
.window {
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 4px);
  background: var(--card);
  filter: drop-shadow(
    0 24px 48px color-mix(in srgb, var(--foreground) 10%, transparent)
  );
}

.hero-window {
  margin-top: 56px;
}

.section {
  margin-top: 128px;
}

.section-title {
  margin: 0;
  text-align: center;
  font-size: clamp(1.75rem, 3.6vw, 2.5rem);
  font-weight: 650;
  line-height: 1.15;
  letter-spacing: -0.03em;

  &.left {
    text-align: left;
  }
}

.section-text {
  margin: 14px auto 40px;
  max-width: 520px;
  text-align: center;
  color: var(--muted-foreground);
  font-size: 1.0625rem;
  line-height: 1.6;

  &.left {
    margin-left: 0;
    text-align: left;
  }
}

.showcase {
  display: grid;
  gap: 40px;
  align-items: center;

  @media (min-width: $breakpoint-lg-min) {
    grid-template-columns: 340px 1fr;
    gap: 56px;
  }

  .section-text {
    margin-bottom: 0;
  }
}

.use-cases {
  list-style: none;
  margin: 32px 0 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;

  li {
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 8px 16px;
    background: var(--card);
    font-size: 0.9375rem;
  }
}

.closing {
  margin-bottom: 128px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 28px;
}
</style>
